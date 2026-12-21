import { z } from "zod";
import { AiError } from "./errors";
import type { ClaudeModel } from "@/lib/storage/ai-settings";

// Claude со СВОИМ ключом учителя. Запрос — обычный fetch к Messages API, без библиотеки
// (как и Gemini, и Supabase в этом проекте). Ответ — JSON строго по схеме
// (structured outputs: output_config.format), потом всё равно проверяем zod.

const API = "https://api.anthropic.com/v1";
const VERSION = "2026-10-21";

// Claude принимает не всю JSON Schema: у каждого объекта нужно additionalProperties: false,
// а ограничения чисел, длины строк и списков не поддерживаются. Их убираем —
// количество задаёт промпт, а ответ всё равно проверяет zod.
const DROP = new Set(["$schema", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "maxItems", "pattern", "default"]);
const FORMATS = new Set(["date-time", "time", "date", "duration", "email", "hostname", "uri", "ipv4", "ipv6", "uuid"]);

function forClaude(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(forClaude);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (DROP.has(key)) continue;
    if (key === "minItems" && typeof value === "number" && value > 1) continue;
    if (key === "format" && !FORMATS.has(String(value))) continue;
    out[key] = forClaude(value);
  }
  if (out.type === "object") out.additionalProperties = false;
  return out;
}

const headers = (key: string) => ({
  "Content-Type": "application/json",
  "x-api-key": key,
  "anthropic-version": VERSION,
});

/** Проверка ключа при сохранении: список моделей бесплатный и отвечает 401 на чужой ключ */
export async function claudeKeyWorks(key: string) {
  const response = await fetch(`${API}/models?limit=1`, { headers: headers(key), signal: AbortSignal.timeout(15_000) }).catch(() => null);
  return response?.ok === true;
}

interface MessageResponse {
  stop_reason?: string;
  content?: { type: string; text?: string }[];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function claudeJson<T>(key: string, model: ClaudeModel, schema: z.ZodType<T>, system: string, prompt: string): Promise<T> {
  const sonnet = model === "claude-sonnet-5-5";
  const body = JSON.stringify({
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: prompt }],
    // effort low: для заполнения готовой схемы долгие размышления не нужны — быстрее и дешевле
    output_config: { effort: "low", format: { type: "json_schema", schema: forClaude(z.toJSONSchema(schema, { io: "input" })) } },
    // Если Sonnet откажется отвечать (ложное срабатывание фильтра), API сам повторит запрос на запасной модели
    ...(sonnet ? { fallbacks: "default" } : {}),
  });
  const send = () =>
    fetch(`${API}/messages`, {
      method: "POST",
      headers: { ...headers(key), ...(sonnet ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) },
      body,
      signal: AbortSignal.timeout(240_000),
    }).catch(() => null);

  // Одна повторная попытка, если ответ не прошёл проверку zod (например, баллы ҚМЖ не сошлись)
  for (let attempt = 1; attempt <= 2; attempt++) {
    let response = await send();
    // 529/500/503 — перегрузка у Anthropic, обычно на секунды
    for (const pause of [3_000, 8_000]) {
      if (!response || ![500, 503, 529].includes(response.status)) break;
      await wait(pause);
      response = await send();
    }
    if (response?.status === 429) {
      await wait(5_000);
      response = await send();
    }

    if (!response) throw new AiError("unavailable", "Claude не ответил");
    if (response.status === 401 || response.status === 403) throw new AiError("bad_key", "Ключ Claude не подходит");
    if (response.status === 429) throw new AiError("rate_limit", "Лимит запросов Claude");
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.error("Claude error", response.status, text.slice(0, 500));
      if (response.status === 400 && /credit balance/i.test(text)) throw new AiError("no_credit", "На счёте Claude нет денег");
      throw new AiError("unavailable", `Claude вернул ошибку ${response.status}`);
    }

    const data = (await response.json()) as MessageResponse;
    // refusal — отказ отвечать, max_tokens — ответ оборван: JSON неполный
    if (data.stop_reason === "refusal" || data.stop_reason === "max_tokens") {
      console.warn(`Claude stop_reason ${data.stop_reason} (attempt ${attempt})`);
      continue;
    }
    const raw = (data.content ?? []).filter((block) => block.type === "text").map((block) => block.text ?? "").join("");
    try {
      const result = schema.safeParse(JSON.parse(raw));
      if (result.success) return result.data;
      console.warn(`Claude answer does not match schema (attempt ${attempt})`, result.error.issues.slice(0, 3));
    } catch {
      console.warn(`Claude answer is not JSON (attempt ${attempt})`);
    }
  }
  throw new AiError("bad_response", "Claude ответил не по схеме");
}
