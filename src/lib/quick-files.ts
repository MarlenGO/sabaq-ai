import { DOCX_TYPE } from "@/documents/docx";
import type { KmzhAi, KmzhDoc } from "@/lib/kmzh/schema";
import { track } from "@/lib/track";
import type { DocFields } from "@/types/documents";
import type { TopicPackage } from "@/types/topic-package";

// Скачивание одним нажатием на телефоне (MobileHome): ҚМЖ — в Word, презентация — в PPTX,
// без открытия страницы документа. То же самое делает расширение (extension/src/panel.ts).

type KmzhFields = Pick<DocFields, "topic" | "grade"> &
  Partial<Pick<DocFields, "section" | "objective" | "teacher" | "date" | "textbook" | "orientation">>;

/** ҚМЖ = ответ AI + поля учителя; Word собирает сервер по шаблону */
export async function downloadKmzh(ai: KmzhAi, fields: KmzhFields) {
  const word: KmzhDoc = {
    ...ai,
    teacher_name: fields.teacher?.trim() ?? "",
    date: fields.date?.trim() ?? "",
    grade: String(fields.grade),
    topic: fields.topic,
    section: fields.section?.trim() || ai.section,
    learning_objective: fields.objective?.trim() || ai.learning_objective,
    textbook_ref: fields.textbook?.trim() ?? "",
  };
  const response = await fetch("/api/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word, landscape: fields.orientation !== "portrait" }),
  });
  if (!response.ok) throw new Error(`word ${response.status}`);
  const url = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type: DOCX_TYPE }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `ҚМЖ - ${fields.topic.replace(/[\\/:*?"<>|]+/g, " ").trim().slice(0, 80)}.docx`;
  link.click();
  // Телефон забирает файл не сразу — ссылку держим подольше
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Сохранённый ҚМЖ из «Тарих»: поля и ответ AI берём с сервера */
export async function downloadSavedKmzh(id: string) {
  const response = await fetch(`/api/documents/${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error(`document ${response.status}`);
  const doc = (await response.json()) as { fields: KmzhFields; content: KmzhAi };
  await downloadKmzh(doc.content, doc.fields);
}

export async function downloadLesson(id: string) {
  const response = await fetch(`/api/lessons/${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error(`lesson ${response.status}`);
  const pkg = (await response.json()) as TopicPackage;
  // Сборка PPTX тяжёлая — загружаем её код только при скачивании
  const [{ exportPptx }, { templateOf }] = await Promise.all([import("@/slides/export-pptx"), import("@/slides/templates")]);
  await exportPptx(pkg);
  track({ type: "pptx", lessonId: id, templateId: templateOf(pkg).id });
}
