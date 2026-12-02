import { z } from "zod";

// Единственное место, которое знает про Gemini. Если позже добавим запасной
// провайдер (Groq и т.п.), он получит такую же функцию generateJson.
//
// Используем generateContent: Google называет его legacy рядом с новым
// Interactions API, но он «fully supported» и формат ответа у него устоявшийся.

const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export class AiError extends Error {
  constructor(
    public code: "no_key" | "rate_limit" | "bad_response" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}

export function hasAiKey() {
  return Boolean(process.env.GEMINI_API_KEY);
}

// Gemini отклоняет «тяжёлые» схемы с ошибкой 400 INVALID_ARGUMENT: у нас это
// maxItems во вложенных списках (до 30 вопросов × 4 варианта). Убираем его —
// сколько элементов нужно, сказано в промпте, а ответ всё равно проверяет zod.
function withoutMaxItems(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(withoutMaxItems);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => key !== "maxItems")
      .map(([key, value]) => [key, withoutMaxItems(value)]),
  );
}

// JSON Schema для Gemini строим из той же схемы zod, которой потом проверяем ответ
function toGeminiSchema(schema: z.ZodType) {
  const jsonSchema: Record<string, unknown> = z.toJSONSchema(schema, { io: "input" });
  delete jsonSchema.$schema;
  return withoutMaxItems(jsonSchema);
}

interface GenerateContentResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

/** temperature — смелость модели: 0.4 по умолчанию (меньше ошибок), выше — разнообразнее (ҚМЖ) */
export async function generateJson<T>(schema: z.ZodType<T>, system: string, prompt: string, { temperature = 0.4 } = {}): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("no_key", "GEMINI_API_KEY не задан в .env.local");
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  const send = () =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: toGeminiSchema(schema),
          temperature,
        },
      }),
      signal: AbortSignal.timeout(90_000),
    }).catch(() => null);

  // Одна повторная попытка: изредка модель отвечает не по схеме
  for (let attempt = 1; attempt <= 2; attempt++) {
    let response = await send();
    // 503/500 — у Google перегрузка, обычно на несколько секунд: пробуем ещё дважды с паузой
    for (const pause of [3_000, 8_000]) {
      if (!response || (response.status !== 503 && response.status !== 500)) break;
      await new Promise((resolve) => setTimeout(resolve, pause));
      response = await send();
    }
    // 429 — запросов в минуту больше, чем разрешает бесплатный тариф: ждём 5 с, не больше двух раз
    for (let retry = 0; retry < 2 && response?.status === 429; retry++) {
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      response = await send();
    }

    if (!response) throw new AiError("unavailable", "Gemini не ответил");
    if (response.status === 429) throw new AiError("rate_limit", "Лимит бесплатных запросов Gemini");
    if (!response.ok) {
      console.error("Gemini error", response.status, await response.text().catch(() => ""));
      throw new AiError("unavailable", `Gemini вернул ошибку ${response.status}`);
    }

    const data = (await response.json()) as GenerateContentResponse;
    const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

    try {
      const result = schema.safeParse(JSON.parse(raw));
      if (result.success) return result.data;
      console.warn(`Gemini answer does not match schema (attempt ${attempt})`, result.error.issues.slice(0, 3));
    } catch {
      console.warn(`Gemini answer is not JSON (attempt ${attempt})`);
    }
  }

  throw new AiError("bad_response", "Gemini ответил не по схеме");
}
