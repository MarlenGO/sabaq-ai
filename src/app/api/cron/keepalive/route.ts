import { count } from "@/lib/db";

// GET /api/cron/keepalive — «будильник» для Supabase. Бесплатный проект Supabase засыпает,
// если к базе 7 дней не было запросов (например, на каникулах). Vercel Cron (vercel.json)
// вызывает этот адрес раз в день, и мы делаем один маленький запрос к базе.
//
// Vercel сам шлёт заголовок Authorization: Bearer <CRON_SECRET> — без секрета адрес закрыт,
// чтобы его не дёргал кто угодно.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const users = await count("users");
    return Response.json({ ok: true, users, at: new Date().toISOString() });
  } catch (error) {
    console.error("keepalive: база не ответила", error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
