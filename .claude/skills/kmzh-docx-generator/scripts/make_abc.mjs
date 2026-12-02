// Делает шаблон ҚМЖ с блоками A / B / C (по образцу коллеги) из размеченного kmzh.docx.
// Запуск: node .claude/skills/kmzh-docx-generator/scripts/make_abc.mjs templates/kmzh.docx templates/kmzh-abc.docx
//
// Таблицы, шрифт и ширины колонок — те же, что в kmzh.docx. Меняется только:
// 1) первая колонка этапов: новые подписи и минуты (всего 45 минут);
// 2) строки 1-, 2-, 3-тапсырма становятся A, B, C блогы (теги task1_ / task2_ / task3_ те же);
// 3) у A блогы дескрипторы с баллами, как у B и C: ячейку «Оқушының іс-әрекеті»
//    копируем из строки 2-тапсырма с task2_ → task1_;
// 4) строки 4-тапсырма нет (у блоков A/B/C всегда три задания).
import fs from "node:fs";
import PizZip from "pizzip";

const [src, out] = process.argv.slice(2);
const zip = new PizZip(fs.readFileSync(src));
let xml = zip.file("word/document.xml").asText();

// Основная таблица — вторая в документе
const mainStart = xml.indexOf("<w:tbl>", xml.indexOf("<w:tbl>") + 1);
const mainEnd = xml.indexOf("</w:tbl>", mainStart);
const rowRe = /<w:tr[ >][\s\S]*?<\/w:tr>/g;
rowRe.lastIndex = mainStart;
const rows = [];
for (let m; (m = rowRe.exec(xml)) && m.index < mainEnd; ) rows.push({ start: m.index, text: m[0] });
// 0 шапка, 1 org, 2 start, 3 new, 4–6 task1–3, 7 task4, 8 sen, 9 end
if (rows.length !== 10 || !rows[7].text.includes("{#has_task4}") || !rows[9].text.includes("end_teacher")) {
  throw new Error(`ожидалась размеченная таблица из 10 строк, найдено ${rows.length}`);
}

const cells = (row) => [...row.matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((m) => m[0]);
const size = "<w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>";
const esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Первая ячейка: первая строка жирная, остальные — через перенос строки */
function label(oldCell, [first, ...rest]) {
  const tcPr = oldCell.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/)[0];
  const runs =
    `<w:r><w:rPr><w:b/>${size}</w:rPr><w:t xml:space="preserve">${esc(first)}</w:t></w:r>` +
    rest.map((line) => `<w:r><w:rPr>${size}</w:rPr><w:br/><w:t xml:space="preserve">${esc(line)}</w:t></w:r>`).join("");
  return `<w:tc>${tcPr}<w:p><w:pPr><w:rPr>${size}</w:rPr></w:pPr>${runs}</w:p></w:tc>`;
}

// Подписи этапов — как в preview.ts (stageLabels для levels). Минуты: 5 + 4 + 14 + 5 + 5 + 6 + 6 = 45
const labels = {
  1: ["Сабақтың басы", "Ұйымдастыру, үй тапсырмасы", "5 минут"],
  2: ["Қызығушылықты ояту", "4 минут"],
  3: ["Сабақтың ортасы", "Жаңа білім және үлгі", "14 минут"],
  4: ["A блогы", "Білу және түсіну", "3 балл", "5 минут"],
  5: ["B блогы", "Қолдану", "3 балл", "5 минут"],
  6: ["C блогы", "Контекстік тапсырма", "4 балл", "6 минут"],
  9: ["Сабақтың соңы", "Қорытынды және рефлексия", "6 минут"],
};

const task2Student = cells(rows[5].text)[2];
const newRows = rows.map((row, i) => {
  if (i === 7) return ""; // 4-тапсырма не нужна
  if (!labels[i]) return row.text;
  const parts = cells(row.text);
  let text = row.text.replace(parts[0], () => label(parts[0], labels[i]));
  if (i === 4) text = text.replace(parts[2], () => task2Student.replaceAll("task2_", "task1_"));
  return text;
});

xml = xml.slice(0, rows[0].start) + newRows.join("") + xml.slice(rows[9].start + rows[9].text.length);
if (xml.includes("task4_") || xml.includes("{task1_min}")) throw new Error("остались теги 4-тапсырма или минут");
zip.file("word/document.xml", xml);
fs.writeFileSync(out, zip.generate({ type: "nodebuffer", compression: "DEFLATE" }));
console.log("ok", out);
