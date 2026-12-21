import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// «Сейф» для чужих секретов в базе — например, API-ключа Claude учителя.
// Шифр AES-256-GCM: без ключа сервера (AI_KEYS_SECRET, иначе SUPABASE_SECRET_KEY)
// строка в базе бесполезна, а подделку GCM замечает сам.
// Формат: v1.<iv>.<tag>.<данные>, всё в base64url.

function serverKey() {
  const secret = process.env.AI_KEYS_SECRET || process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("AI_KEYS_SECRET не задан");
  return createHash("sha256").update(secret).digest();
}

export function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", serverKey(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

/** null — строка испорчена или сменился ключ сервера: учителю придётся ввести ключ заново */
export function unseal(sealed: string): string | null {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", serverKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
