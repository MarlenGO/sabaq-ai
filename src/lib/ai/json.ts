import type { z } from "zod";
import { currentUser } from "@/lib/auth";
import { aiChoice } from "@/lib/storage/ai-settings";
import { claudeJson } from "./claude";
import { geminiJson } from "./gemini";

// Один вход для всех генераций: ответ JSON строго по схеме zod.
// Кто пишет — решает учитель в «Баптаулар»: Gemini (ключ сайта, по умолчанию)
// или Claude (свой ключ). Учителя узнаём по запросу (cookie или токен расширения),
// поэтому вызывающему коду ничего передавать не нужно.

/** temperature — смелость модели (только Gemini; у новых моделей Claude её задать нельзя) */
export async function generateJson<T>(schema: z.ZodType<T>, system: string, prompt: string, options: { temperature?: number } = {}): Promise<T> {
  const user = await currentUser().catch(() => null);
  const choice = user ? await aiChoice(user.id) : null;
  if (choice?.provider === "claude") return claudeJson(choice.key, choice.model, schema, system, prompt);
  return geminiJson(schema, system, prompt, options);
}
