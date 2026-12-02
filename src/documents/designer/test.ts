import { ClipboardCheck, PencilLine } from "lucide-static";
import type { Language } from "@/types/topic-package";
import type { DocData } from "@/types/documents";
import type { Theme } from "@/themes";
import { schoolGrade } from "@/lib/labels";
import type { DocMeta } from "../render";
import { banner, esc, fields, footerBand, note, pageBreak, section, sheet, taskCard, totalBox } from "./components";

// Тест в дизайнерском оформлении: те же вопросы, варианты и ключ, что в простом
// (render.ts → test), только разложены по карточкам. Лист ученика и лист ответов
// учителю — одна серия: одинаковый баннер, номера и нижняя полоса.

const LETTERS = ["A", "B", "C", "D"];

const copy = {
  kk: {
    test: "Тест",
    questions: (n: number) => `${n} сұрақ`,
    grade: (g: number) => `${g}-сынып`,
    name: "Аты-жөні:",
    date: "Күні:",
    point: "1 балл",
    sheet: "Жауаптар кестесі",
    sheetHint: "Әр сұрақтың астына таңдаған әрпіңді жаз",
    total: "Жалпы балл:",
    hintTitle: "Бағалау",
    hint: "Әр дұрыс жауап — 1 балл.",
    motto: "Мұқият оқы  •  Асықпа  •  Жауабыңды тексер",
    teacherTitle: "Мұғалімге арналған жауаптар",
    key: "Жауап кілті",
    scale: "Бағалау шкаласы",
    range: (a: number, b: number) => (a === b ? `${a} дұрыс` : `${a}–${b} дұрыс`),
    teacherMotto: "Әділ бағалау — оқушыға құрмет",
  },
  ru: {
    test: "Тест",
    questions: (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "вопрос" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "вопроса" : "вопросов"}`,
    grade: (g: number) => `${g} класс`,
    name: "ФИО:",
    date: "Дата:",
    point: "1 балл",
    sheet: "Бланк ответов",
    sheetHint: "Под номером вопроса впиши выбранную букву",
    total: "Итоговый балл:",
    hintTitle: "Оценивание",
    hint: "Каждый верный ответ — 1 балл.",
    motto: "Читай внимательно  •  Не спеши  •  Проверь ответы",
    teacherTitle: "Ответы для учителя",
    key: "Ключ ответов",
    scale: "Шкала оценок",
    range: (a: number, b: number) => (a === b ? `${a} верных` : `${a}–${b} верных`),
    teacherMotto: "Справедливая оценка — уважение к ученику",
  },
} satisfies Record<Language, unknown>;

/** Сколько верных ответов нужно на каждую оценку — по той же функции, что и в играх */
function scale(total: number) {
  return [5, 4, 3, 2]
    .map((mark) => {
      const hits = Array.from({ length: total + 1 }, (_, n) => n).filter((n) => schoolGrade(n, total) === mark);
      return hits.length ? { mark, from: hits[0], to: hits[hits.length - 1] } : null;
    })
    .filter((x) => x !== null);
}

/** Строки по 10 вопросов: номер сверху, пустая клетка снизу (на листе ответов — буква) */
function answerGrid(count: number, letters?: string[]) {
  const rows = Array.from({ length: Math.ceil(count / 10) }, (_, r) => r * 10);
  return `<table class="dz-grid">${rows
    .map((start) => {
      const nums = Array.from({ length: 10 }, (_, i) => start + i);
      return `<tr>${nums.map((n) => `<th>${n < count ? n + 1 : ""}</th>`).join("")}</tr><tr>${nums
        .map((n) => `<td>${letters && n < count ? letters[n] : ""}</td>`)
        .join("")}</tr>`;
    })
    .join("")}</table>`;
}

export function designerTest(d: DocData["test"], m: DocMeta, theme: Theme, art?: string) {
  const l = copy[m.language];
  const n = d.questions.length;
  const sub = `${m.subjectName}  •  ${l.grade(m.grade)}`;
  // Короткие варианты — в две колонки, длинные — каждый на своей строке
  const two = (options: string[]) => options.every((o) => o.length <= 38);

  const student = [
    m.school.trim() ? `<p class="dz-school">${esc(m.school.trim())}</p>` : "",
    banner({ title: m.topic, sub, art, seal: { big: l.test, small: l.questions(n) } }),
    fields([{ label: l.name }, { label: l.date, value: m.date.trim(), short: true }]),
    note(PencilLine, d.instructions),
    ...d.questions.map((q, i) =>
      taskCard(
        i + 1,
        q.question,
        `<div class="dz-opts${two(q.options) ? " two" : ""}">${q.options
          .map((o, j) => `<p class="dz-opt"><span class="dz-letter">${LETTERS[j]}</span><span>${esc(o)}</span></p>`)
          .join("")}</div>`,
        l.point,
      ),
    ),
    section(l.sheet),
    `<p style="font-size:9.5pt;color:var(--mut);margin:-2pt 2pt 5pt">${esc(l.sheetHint)}</p>`,
    answerGrid(n),
    totalBox(l.total, n, { svg: ClipboardCheck, title: l.hintTitle, text: l.hint }),
    footerBand(l.motto),
  ];

  const teacher = [
    pageBreak(),
    banner({ title: l.teacherTitle, sub: `${m.topic}  •  ${l.grade(m.grade)}`, seal: { big: l.test, small: l.key } }),
    section(l.key),
    answerGrid(n, d.questions.map((q) => LETTERS[q.correct])),
    section(l.scale),
    `<div class="dz-scale">${scale(n)
      .map((s) => `<div class="dz-mark"><b>${s.mark}</b><span>${esc(l.range(s.from, s.to))}</span></div>`)
      .join("")}</div>`,
    footerBand(l.teacherMotto),
  ];

  return sheet(theme, [...student, ...teacher].join(""));
}
