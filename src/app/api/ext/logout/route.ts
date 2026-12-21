import { logoutToken } from "@/lib/auth";

// POST /api/ext/logout — «Шығу» в расширении: его токен больше не действует
export async function POST() {
  await logoutToken();
  return Response.json({ ok: true });
}
