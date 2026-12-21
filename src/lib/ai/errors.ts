// Ошибки AI, общие для Gemini и Claude. errorResponse (lib/api-errors.ts)
// превращает их в понятный учителю текст на языке сайта.
export class AiError extends Error {
  constructor(
    public code: "no_key" | "rate_limit" | "bad_response" | "unavailable" | "bad_key" | "no_credit",
    message: string,
  ) {
    super(message);
  }
}
