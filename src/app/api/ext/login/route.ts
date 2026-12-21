import { z } from "zod";
import { apiError } from "@/lib/api-errors";
import { loginWithToken } from "@/lib/auth";

const schema = z.object({ login: z.string().trim().min(1).max(100), password: z.string().min(1).max(200) });

// POST /api/ext/login — вход из расширения браузера: тот же логин и пароль, что на сайте,
// но токен приходит в ответе (расширение хранит его у себя, cookie сайта не трогаем)
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("loginWrong", 400);
  const result = await loginWithToken(parsed.data.login, parsed.data.password);
  if (result.ok) return Response.json({ token: result.token, name: result.name });
  const codes = { wrong: "loginWrong", pending: "loginPending", blocked: "loginBlocked" } as const;
  return apiError(codes[result.reason], result.reason === "wrong" ? 401 : 403);
}
