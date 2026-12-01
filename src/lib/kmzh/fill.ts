import fs from "node:fs";
import path from "node:path";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { kmzhStages, taskCountOf, taskMinutes, type KmzhDoc } from "./schema";

// Word из шаблона templates/kmzh.docx: оформление (таблицы, шрифт, ширины колонок)
// берётся из шаблона, мы только подставляем текст. Шаблон руками в Word не правим —
// теги развалятся; новый шаблон размечает .claude/skills/kmzh-docx-generator/scripts/build_template.py.

/** Шаблон ҚМЖ — альбомный: ширина текста 16838 − 2 × 567 twips */
const LANDSCAPE_TEXT = 15704;
/** Книжный лист: 11906 − 2 × 567 twips */
const PORTRAIT_TEXT = 10772;

/**
 * Книжный ҚМЖ: тот же шаблон, но лист повёрнут, а ширины таблиц и ячеек
 * уменьшены пропорционально — чтобы всё поместилось по ширине страницы.
 */
function toPortrait(xml: string) {
  const k = PORTRAIT_TEXT / LANDSCAPE_TEXT;
  const scale = (w: string) => String(Math.round(Number(w) * k));
  return xml
    .replace(/<w:pgSz [^>]*\/>/, '<w:pgSz w:w="11906" w:h="16838"/>')
    .replace(/<w:gridCol w:w="(\d+)"/g, (_, w) => `<w:gridCol w:w="${scale(w)}"`)
    .replace(/<w:(tcW|tblW) w:w="(\d+)" w:type="dxa"/g, (_, tag, w) => `<w:${tag} w:w="${scale(w)}" w:type="dxa"`);
}

export function fillKmzh(doc: KmzhDoc, { portrait = false }: { portrait?: boolean } = {}): Buffer {
  const data: Record<string, unknown> = { ...doc };
  // Как в scripts/test-fill.mjs: пробел после жирного заголовка, дескрипторы ЖИ одной строкой
  for (const id of kmzhStages) {
    data[`${id}_teacher`] = doc[`${id}_teacher`].map((b) => ({ title: b.title, sp: b.title ? " " : "", text: b.text }));
  }
  data.task1_descriptors = doc.task1_descriptors.join("; ") + ".";
  // 4-тапсырма: строка шаблона с условием {#has_task4}; минуты заданий меняются
  const count = taskCountOf(doc);
  data.has_task4 = count === 4;
  if (doc.task4_teacher) {
    data.task4_teacher = doc.task4_teacher.map((b) => ({ title: b.title, sp: b.title ? " " : "", text: b.text }));
  }
  taskMinutes(count).forEach((minutes, i) => (data[`task${i + 1}_min`] = minutes));

  const template = fs.readFileSync(path.join(process.cwd(), "templates", "kmzh.docx"));
  const word = new Docxtemplater(new PizZip(template), { paragraphLoop: true, linebreaks: true });
  word.render(data);
  const zip = word.getZip();
  if (portrait) zip.file("word/document.xml", toPortrait(zip.file("word/document.xml")!.asText()));
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
}
