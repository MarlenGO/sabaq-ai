// Нарезка наборов SVG из папки svg/ (её нет в git) в отдельные иллюстрации
// public/illustrations/<id>.svg. Что откуда вырезать — в sets.json.
//
//   node scripts/illustrations/cut.mjs            — все наборы
//   node scripts/illustrations/cut.mjs lab        — один набор (по полю id)
//
// Как работает. Файлы — экспорт из PDF: плоский список элементов (path, g)
// с общими clipPath в <defs>. Для каждого элемента считаем рамку (resvg,
// долго — результат кэшируется в tmp/illustrations/bbox/). Дальше элемент
// попадает в рисунок, если центр его рамки внутри прямоугольника рисунка
// (режим "rects", прямоугольники в пикселях превью шириной px) или если он в
// выбранной группе соседних элементов (режим "clusters"). Фон — элементы
// размером больше половины листа и номера из drop — выбрасываем, подписи
// просто не попадают ни в один прямоугольник. viewBox = рамка рисунка.
// Контактный лист для проверки глазами — tmp/illustrations/sheet-<id>.png.
import { Resvg } from "@resvg/resvg-js";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sets = JSON.parse(fs.readFileSync(path.join(root, "scripts/illustrations/sets.json"), "utf8"));
const outDir = path.join(root, "public/illustrations");
const tmpDir = path.join(root, "tmp/illustrations");
fs.mkdirSync(path.join(tmpDir, "bbox"), { recursive: true });
fs.mkdirSync(outDir, { recursive: true });
const ser = new XMLSerializer();

function load(file) {
  const doc = new DOMParser().parseFromString(fs.readFileSync(path.join(root, "svg", file), "utf8"), "image/svg+xml");
  const svg = doc.documentElement;
  const kids = Array.from(svg.childNodes).filter((n) => n.nodeType === 1);
  const defs = kids.find((k) => k.tagName === "defs");
  const defMap = {};
  if (defs) for (const n of Array.from(defs.childNodes).filter((n) => n.nodeType === 1)) defMap[n.getAttribute("id")] = n;
  const [, , W, H] = svg.getAttribute("viewBox").split(/\s+/).map(Number);
  // Какие определения (clipPath, шрифты…) нужны куску SVG — рекурсивно
  const refs = (xml, seen = new Set()) => {
    for (const m of xml.matchAll(/url\(#([^)]+)\)|xlink:href="#([^"]+)"/g)) {
      const id = m[1] || m[2];
      if (seen.has(id) || !defMap[id]) continue;
      seen.add(id);
      refs(ser.serializeToString(defMap[id]), seen);
    }
    return seen;
  };
  const defsFor = (xml) => [...refs(xml)].map((id) => ser.serializeToString(defMap[id])).join("");
  return { kids, W, H, defsFor };
}

function bboxes(set, src) {
  const cache = path.join(tmpDir, "bbox", set.file.replace(/\.svg$/, ".json"));
  if (fs.existsSync(cache)) return JSON.parse(fs.readFileSync(cache, "utf8"));
  console.log(`  рамки элементов ${set.file} (несколько минут)…`);
  const head = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${src.W} ${src.H}" width="${src.W}" height="${src.H}">`;
  const out = [];
  src.kids.forEach((k, i) => {
    if (k.tagName === "defs") return;
    const xml = ser.serializeToString(k);
    let bb = null;
    try {
      const b = new Resvg(`${head}<defs>${src.defsFor(xml)}</defs>${xml}</svg>`).getBBox();
      if (b) bb = [b.x, b.y, b.width, b.height].map((v) => +v.toFixed(2));
    } catch {
      // элемент без формы — пропускаем
    }
    out.push({ i, bb });
  });
  fs.writeFileSync(cache, JSON.stringify(out));
  return out;
}

const union = (els) => {
  const x0 = Math.min(...els.map((e) => e.bb[0]));
  const y0 = Math.min(...els.map((e) => e.bb[1]));
  const x1 = Math.max(...els.map((e) => e.bb[0] + e.bb[2]));
  const y1 = Math.max(...els.map((e) => e.bb[1] + e.bb[3]));
  return [x0, y0, x1 - x0, y1 - y0];
};

// Режим "rects": центр элемента внутри прямоугольника рисунка
function byRects(set, src, all) {
  const k = src.W / set.px;
  const drop = new Set(set.drop ?? []);
  // dropFill — цвета фона (пятна, формулы на заднем плане)
  const dropFill = new Set(set.dropFill ?? []);
  const fill = (e) => src.kids[e.i].getAttribute?.("fill");
  // dropTags — например "use": буквы формул на фоне сделаны глифами шрифта
  const dropTags = new Set(set.dropTags ?? []);
  const isBg = (e) =>
    e.bb[2] * e.bb[3] > (set.maxArea ?? 0.5) * src.W * src.H || drop.has(e.i) || dropFill.has(fill(e)) || dropTags.has(src.kids[e.i].tagName);
  const els = all.filter((e) => !isBg(e));
  return Object.entries(set.items).map(([name, rects]) => {
    const R = rects.map((r) => r.map((v) => v * k));
    const area = R.reduce((s, r) => s + r[2] * r[3], 0);
    const kept = els.filter((e) => {
      const cx = e.bb[0] + e.bb[2] / 2;
      const cy = e.bb[1] + e.bb[3] / 2;
      return e.bb[2] * e.bb[3] <= 3 * area && R.some((r) => cx >= r[0] && cx <= r[0] + r[2] && cy >= r[1] && cy <= r[1] + r[3]);
    });
    if (!kept.length) throw new Error(`${set.id}: пустой рисунок ${name}`);
    const box = union(kept);
    // Общие элементы: одна заливка бывает на несколько рисунков сразу. Берём её,
    // если она пересекает рисунок и намного больше его — лишнее срежет viewBox.
    const ids = new Set(kept.map((e) => e.i));
    const [x0, y0] = box;
    const x1 = box[0] + box[2];
    const y1 = box[1] + box[3];
    const shared = (set.noShared ?? []).includes(name)
      ? []
      : els.filter(
          (e) =>
            !ids.has(e.i) &&
            e.bb[0] < x1 && e.bb[0] + e.bb[2] > x0 && e.bb[1] < y1 && e.bb[1] + e.bb[3] > y0 &&
            (e.bb[2] > box[2] * 1.2 || e.bb[3] > box[3] * 1.2),
        );
    return { name, box, els: [...kept, ...shared].map((e) => e.i), crop: shared.length > 0 };
  });
}

// Режим "clusters": соседние (пересекающиеся с зазором gap) элементы — одна группа,
// рисунок = группы с номерами из items (группы упорядочены по рядам, слева направо)
function byClusters(set, src, all) {
  const items = all.filter((e) => e.bb[2] * e.bb[3] <= 0.5 * src.W * src.H);
  const g = set.gap ?? 0;
  const p = items.map((_, i) => i);
  const f = (i) => (p[i] === i ? i : (p[i] = f(p[i])));
  const ov = (A, B) => A[0] - g < B[0] + B[2] && B[0] - g < A[0] + A[2] && A[1] - g < B[1] + B[3] && B[1] - g < A[1] + A[3];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (ov(items[i].bb, items[j].bb)) p[f(i)] = f(j);
  const groups = {};
  items.forEach((e, i) => (groups[f(i)] ??= []).push(e));
  const row = src.H / 8;
  const list = Object.values(groups)
    .map((es) => ({ box: union(es), els: es }))
    .sort((A, B) => Math.round(A.box[1] / row) - Math.round(B.box[1] / row) || A.box[0] - B.box[0]);
  return Object.entries(set.items).map(([name, idx]) => {
    const es = idx.flatMap((i) => list[i].els);
    return { name, box: union(es), els: es.map((e) => e.i), crop: false };
  });
}

function write(src, item) {
  const els = [...item.els].sort((a, b) => a - b).map((i) => ser.serializeToString(src.kids[i])).join("\n");
  const defs = src.defsFor(els);
  const pad = item.crop ? 0 : Math.max(item.box[2], item.box[3]) * 0.02;
  const vb = [item.box[0] - pad, item.box[1] - pad, item.box[2] + 2 * pad, item.box[3] + 2 * pad].map((v) => +v.toFixed(2));
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb.join(" ")}" width="${vb[2]}" height="${vb[3]}">${defs ? `<defs>${defs}</defs>` : ""}\n${els}\n</svg>\n`;
  // Лишняя точность в путях (координаты в десятых долях пункта) — только вес файла
  svg = svg.replace(/ d="([^"]*)"/g, (_, d) => ` d="${d.replace(/(\d+\.\d)\d+/g, "$1")}"`).replace(/ xmlns:inkscape="[^"]*"/g, "");
  fs.writeFileSync(path.join(outDir, `${item.name}.svg`), svg);
}

// Контактный лист: все рисунки набора сеткой на шахматке (видна прозрачность)
function sheet(id, names) {
  const C = 6;
  const Z = 200;
  let body = "";
  names.forEach((n, i) => {
    const x = (i % C) * Z;
    const y = Math.floor(i / C) * (Z + 20);
    const s = fs.readFileSync(path.join(outDir, `${n}.svg`), "utf8");
    const vb = s.match(/viewBox="([^"]+)"/)[1];
    const inner = s
      .replace(/^[\s\S]*?<svg[^>]*>/, "")
      .replace(/<\/svg>\s*$/, "")
      .replace(/id="([^"]+)"/g, `id="f${i}_$1"`)
      .replace(/#([A-Za-z_][\w-]*)\)/g, `#f${i}_$1)`)
      .replace(/href="#([^"]+)"/g, `href="#f${i}_$1"`);
    body += `<rect x="${x + 4}" y="${y + 4}" width="${Z - 8}" height="${Z - 8}" fill="url(#chk)"/><svg x="${x + 8}" y="${y + 8}" width="${Z - 16}" height="${Z - 16}" viewBox="${vb}">${inner}</svg><text x="${x + Z / 2}" y="${y + Z + 14}" font-size="12" text-anchor="middle" font-family="Arial">${n}</text>`;
  });
  const rows = Math.ceil(names.length / C);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${C * Z}" height="${rows * (Z + 20)}"><defs><pattern id="chk" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff"/><rect width="8" height="8" fill="#eee"/><rect x="8" y="8" width="8" height="8" fill="#eee"/></pattern></defs><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
  fs.writeFileSync(path.join(tmpDir, `sheet-${id}.png`), new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng());
}

const only = process.argv[2];
for (const set of sets) {
  if (only && set.id !== only) continue;
  console.log(set.id);
  const src = load(set.file);
  const all = bboxes(set, src).filter((e) => e.bb && e.bb[2] > 0 && e.bb[3] > 0);
  const items = set.mode === "clusters" ? byClusters(set, src, all) : byRects(set, src, all);
  for (const item of items) write(src, item);
  sheet(set.id, items.map((i) => i.name));
  console.log(`  ${items.length} рисунков → tmp/illustrations/sheet-${set.id}.png`);
}
