import { cache } from "react";
import { q, remove, selectOne, upsert } from "@/lib/db";
import { seal, unseal } from "@/lib/secret-box";

// Какой AI пишет за учителя (таблица ai_settings, по строке на учителя).
// Нет строки — Gemini с ключом сайта. Claude — со СВОИМ ключом учителя:
// ключ хранится только зашифрованным (lib/secret-box.ts) и удаляется,
// как только учитель переключается обратно на Gemini.

export const claudeModels = ["claude-sonnet-5-5", "claude-haiku-5-5"] as const;
export type ClaudeModel = (typeof claudeModels)[number];

export type AiChoice = { provider: "gemini" } | { provider: "claude"; key: string; model: ClaudeModel };

interface Row {
  provider: "gemini" | "claude";
  claude_model: string;
  claude_key: string | null;
}

/** Настройки учителя. Таблицы ещё нет (SQL не запущен) или ключ не расшифровался — Gemini */
export const aiChoice = cache(async (userId: string): Promise<AiChoice> => {
  const row = await selectOne<Row>("ai_settings", `user_id=eq.${q(userId)}&select=provider,claude_model,claude_key`).catch(() => null);
  if (row?.provider !== "claude" || !row.claude_key) return { provider: "gemini" };
  const key = unseal(row.claude_key);
  if (!key) return { provider: "gemini" };
  const model = claudeModels.find((m) => m === row.claude_model) ?? claudeModels[0];
  return { provider: "claude", key, model };
});

/** Для страницы настроек: ключ целиком не отдаём, только последние 4 знака */
export async function aiSettingsView(userId: string) {
  const choice = await aiChoice(userId);
  if (choice.provider === "gemini") return { provider: "gemini" as const, model: claudeModels[0] as ClaudeModel, keyEnd: null };
  return { provider: "claude" as const, model: choice.model, keyEnd: choice.key.slice(-4) };
}

export const switchToClaude = (userId: string, key: string, model: ClaudeModel) =>
  upsert("ai_settings", { user_id: userId, provider: "claude", claude_model: model, claude_key: seal(key), updated_at: new Date().toISOString() });

/** Сменить только модель, ключ остаётся прежним */
export const setClaudeModel = (userId: string, model: ClaudeModel) =>
  upsert("ai_settings", { user_id: userId, claude_model: model, updated_at: new Date().toISOString() });

/** Обратно на Gemini: строку с ключом удаляем целиком */
export const switchToGemini = (userId: string) => remove("ai_settings", `user_id=eq.${q(userId)}`);
