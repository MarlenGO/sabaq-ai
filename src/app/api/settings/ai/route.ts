import { z } from "zod";
import { apiError, errorResponse } from "@/lib/api-errors";
import { currentUser } from "@/lib/auth";
import { claudeKeyWorks } from "@/lib/ai/claude";
import { aiChoice, aiSettingsView, claudeModels, setClaudeModel, switchToClaude, switchToGemini } from "@/lib/storage/ai-settings";

// GET /api/settings/ai — какой AI выбран (ключ Claude целиком не отдаём, только последние 4 знака)
export async function GET() {
  const user = await currentUser();
  if (!user) return apiError("unauthorized", 401);
  return Response.json(await aiSettingsView(user.id));
}

const bodySchema = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("gemini") }),
  z.object({
    provider: z.literal("claude"),
    model: z.enum(claudeModels),
    /** Новый ключ. Пусто — оставить прежний (меняется только модель) */
    key: z.string().trim().max(300).optional(),
  }),
]);

// PUT /api/settings/ai — переключить Gemini / Claude. Новый ключ Claude сначала проверяем у Anthropic
export async function PUT(request: Request) {
  const user = await currentUser();
  if (!user) return apiError("unauthorized", 401);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("badRequest", 400);
  const body = parsed.data;

  try {
    if (body.provider === "gemini") {
      await switchToGemini(user.id);
    } else if (body.key) {
      if (!(await claudeKeyWorks(body.key))) return apiError("claudeBadKey", 400);
      await switchToClaude(user.id, body.key, body.model);
    } else if ((await aiChoice(user.id)).provider === "claude") {
      await setClaudeModel(user.id, body.model);
    } else {
      return apiError("claudeKeyRequired", 400);
    }
    // aiChoice закэширован на время запроса — читаем заново уже в ответе страницы
    return Response.json({ ok: true });
  } catch (error) {
    return await errorResponse(error);
  }
}
