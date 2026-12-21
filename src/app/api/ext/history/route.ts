import { apiError, errorResponse } from "@/lib/api-errors";
import { currentUser } from "@/lib/auth";
import { listLessons } from "@/lib/storage/lessons";
import { listDocuments } from "@/lib/storage/my-documents";

// GET /api/ext/history — «Тарих» для расширения: документы учителя («Менің құжаттарым»)
// и его презентации вперемешку, новые сверху. Те же данные, что на сайте.
export async function GET() {
  const user = await currentUser();
  if (!user) return apiError("unauthorized", 401);
  try {
    const [documents, lessons] = await Promise.all([listDocuments(user.id).catch(() => []), listLessons(user.id, 50)]);
    const items = [
      ...documents.map((d) => ({ type: "document" as const, id: d.id, kind: d.kind, subject: d.subject, topic: d.topic, grade: d.grade, at: d.createdAt })),
      ...lessons.map((l) => ({ type: "lesson" as const, id: l.id, kind: l.deckType ?? "lesson", subject: l.subject, topic: l.topic, grade: l.grade, at: l.createdAt })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 60);
    return Response.json({ name: user.name, items });
  } catch (error) {
    return await errorResponse(error);
  }
}
