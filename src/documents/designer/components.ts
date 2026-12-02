import type { Theme } from "@/themes";

// Детали дизайнерского листа A4 — маленькие функции, каждая отдаёт кусок HTML.
// Цвета, шрифты и радиусы берутся только из темы (CSS-переменные в `themeCss`),
// поэтому эти же детали подойдут и рабочему листу, и любой новой теме.
// Всё рассчитано на печать: фоны не пропадают, карточка не рвётся между страницами.

export const esc = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** Иконка lucide-static (строка SVG) нужного размера; цвет — currentColor */
export const icon = (svg: string, size = 16) =>
  svg.replace(/width="24"/, `width="${size}"`).replace(/height="24"/, `height="${size}"`).replace(/class="[^"]*"/, 'aria-hidden="true"');

/** Стили листа. Все классы с приставкой dz-, чтобы не задеть страницу сайта */
export function themeCss(t: Theme) {
  const c = t.colors;
  return `
.dz{--p:${c.primary};--p2:${c.primary2};--a:${c.accent};--as:${c.accentSoft};--tint:${c.tint};--card:${c.card};--ink:${c.ink};--mut:${c.muted};--line:${c.line};--on:${c.onPrimary};
  --fh:${t.fonts.heading};--fb:${t.fonts.body};--rb:${t.radius.banner};--rc:${t.radius.card};--rp:${t.radius.chip};--sh:${t.shadow.card};
  font-family:var(--fb);font-size:11.5pt;line-height:1.35;color:var(--ink)}
.dz *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.dz p{margin:0}
.dz-school{text-align:right;font-size:9.5pt;color:var(--mut);margin-bottom:4pt}
.dz-banner{display:flex;align-items:center;gap:12pt;background:var(--p);color:var(--on);border-radius:var(--rb);
  padding:12pt 14pt 12pt 18pt;border-bottom:3pt solid var(--a);break-inside:avoid;break-after:avoid;margin-bottom:10pt}
.dz-banner-text{flex:1;min-width:0}
.dz-kicker{font-size:9.5pt;letter-spacing:.04em;opacity:.75;margin-bottom:1pt}
.dz-title{font-family:var(--fh);font-weight:700;font-size:21pt;line-height:1.12}
.dz-sub{font-family:var(--fh);font-weight:700;font-size:12.5pt;color:var(--a);margin-top:3pt}
.dz-art{flex:none;width:66pt;height:66pt;border-radius:50%;background:var(--on);display:flex;align-items:center;justify-content:center;overflow:hidden}
.dz-art img{width:78%;height:78%;object-fit:contain}
.dz-seal{flex:none;width:64pt;height:64pt;border-radius:50%;background:var(--as);color:var(--p);border:2pt solid var(--a);
  box-shadow:0 0 0 2pt var(--p),0 0 0 3pt var(--a);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.1}
.dz-seal b{font-family:var(--fh);font-size:12pt}
.dz-seal span{font-size:8.5pt;font-weight:700;margin-top:2pt}
.dz-fields{display:flex;gap:16pt;margin:0 2pt 10pt;font-size:11pt}
.dz-field{display:flex;align-items:flex-end;gap:6pt;flex:1}
.dz-field b{white-space:nowrap}
.dz-field span{flex:1;border-bottom:.75pt solid var(--ink);min-height:14pt;padding:0 4pt}
.dz-field.short{flex:0 0 34%}
.dz-note{display:flex;align-items:center;gap:9pt;background:var(--as);border:1pt solid var(--a);border-radius:var(--rc);padding:7pt 11pt;margin-bottom:10pt;break-inside:avoid}
.dz-note svg{flex:none;color:var(--p)}
.dz-card{display:grid;grid-template-columns:auto 1fr auto;gap:4pt 9pt;align-items:start;background:var(--card);border:1pt solid var(--line);
  border-radius:var(--rc);box-shadow:var(--sh);padding:8pt 10pt;margin-bottom:6pt;break-inside:avoid}
.dz-num{width:21pt;height:21pt;border-radius:50%;background:var(--p);color:var(--on);font-family:var(--fh);font-weight:700;font-size:10.5pt;
  display:flex;align-items:center;justify-content:center}
.dz-q{font-weight:700;padding-top:2pt}
.dz-pts{font-size:8.5pt;font-weight:700;color:var(--p);background:var(--as);border:.75pt solid var(--a);border-radius:var(--rp);padding:1pt 7pt;white-space:nowrap;margin-top:2pt}
.dz-opts{grid-column:2 / 4;display:grid;gap:3pt 16pt}
.dz-opts.two{grid-template-columns:1fr 1fr}
.dz-opt{display:flex;align-items:center;gap:6pt}
.dz-letter{flex:none;width:15pt;height:15pt;border:1pt solid var(--p2);border-radius:50%;color:var(--p2);font-size:8.5pt;font-weight:700;
  display:inline-flex;align-items:center;justify-content:center}
.dz-section{display:flex;align-items:center;gap:8pt;font-family:var(--fh);font-weight:700;font-size:13pt;color:var(--p);margin:10pt 2pt 6pt;break-after:avoid}
.dz-section::after{content:"";flex:1;height:1pt;background:var(--a)}
.dz-grid{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;border:1pt solid var(--line);border-radius:var(--rc);overflow:hidden;margin-bottom:8pt;break-inside:avoid}
.dz-grid th{background:var(--p);color:var(--on);font-size:9.5pt;padding:2pt 0}
.dz-grid td{height:20pt;border-left:.75pt solid var(--line);text-align:center;font-family:var(--fh);font-weight:700;font-size:12pt;color:var(--p)}
.dz-grid td:first-child{border-left:none}
.dz-grid tr+tr th,.dz-grid tr+tr td{border-top:.75pt solid var(--line)}
.dz-row{display:flex;gap:8pt;align-items:stretch;margin:4pt 0 10pt;break-inside:avoid}
.dz-total{display:flex;align-items:center;gap:10pt;background:var(--p);color:var(--on);border-radius:var(--rc);padding:8pt 12pt;flex:none}
.dz-total b{font-family:var(--fh);font-size:14pt}
.dz-total span{background:var(--as);color:var(--p);border:1.5pt solid var(--a);border-radius:6pt;min-width:70pt;padding:3pt 8pt;text-align:center;font-family:var(--fh);font-weight:700;font-size:14pt}
.dz-hint{flex:1;display:flex;align-items:center;gap:9pt;background:var(--tint);border:1pt solid var(--line);border-radius:var(--rc);padding:7pt 11pt;font-size:10pt}
.dz-hint svg{flex:none;color:var(--p2)}
.dz-hint b{display:block;color:var(--p);font-size:10.5pt}
.dz-scale{display:grid;grid-template-columns:repeat(4,1fr);gap:6pt;margin-bottom:10pt;break-inside:avoid}
.dz-mark{border:1pt solid var(--line);border-radius:var(--rc);overflow:hidden;text-align:center}
.dz-mark b{display:block;background:var(--p);color:var(--on);font-family:var(--fh);font-size:16pt;padding:2pt 0}
.dz-mark span{display:block;padding:3pt 0;font-size:10pt;font-weight:700;color:var(--p)}
.dz-footer{display:flex;align-items:center;justify-content:center;gap:12pt;background:var(--p);color:var(--on);border-top:2.5pt solid var(--a);
  border-radius:var(--rc);padding:6pt 12pt;margin-top:12pt;break-inside:avoid;font-family:var(--fh);font-size:10.5pt;font-weight:700}
.dz-footer svg{flex:none;color:var(--a)}
.dz-break{break-before:page;height:0}
@media screen{.dz-break{border-top:1.5pt dashed var(--line);margin:18pt -40px;height:0}}
`;
}

/** Баннер-заголовок: надпись сверху, крупный заголовок, подзаголовок цвета акцента, картинка и бейдж справа */
export function banner(o: { kicker?: string; title: string; sub?: string; art?: string; seal?: { big: string; small?: string } }) {
  return `<div class="dz-banner">
<div class="dz-banner-text">${o.kicker ? `<p class="dz-kicker">${esc(o.kicker)}</p>` : ""}<p class="dz-title">${esc(o.title)}</p>${
    o.sub ? `<p class="dz-sub">${esc(o.sub)}</p>` : ""
  }</div>${o.art ? `<div class="dz-art"><img src="${esc(o.art)}" alt=""></div>` : ""}${
    o.seal ? `<div class="dz-seal"><b>${esc(o.seal.big)}</b>${o.seal.small ? `<span>${esc(o.seal.small)}</span>` : ""}</div>` : ""
  }</div>`;
}

/** Строка «Аты-жөні: ____  Күні: ____» с линиями для письма от руки */
export const fields = (items: { label: string; value?: string; short?: boolean }[]) =>
  `<div class="dz-fields">${items
    .map((f) => `<p class="dz-field${f.short ? " short" : ""}"><b>${esc(f.label)}</b><span>${esc(f.value ?? "")}</span></p>`)
    .join("")}</div>`;

/** Подсказка на бледном акценте с иконкой */
export const note = (svg: string, text: string) => `<div class="dz-note">${icon(svg, 18)}<p>${esc(text)}</p></div>`;

/** Номер в круглом значке */
export const numberBadge = (n: number) => `<span class="dz-num">${n}</span>`;

/** Бейдж балла */
export const pointsBadge = (text: string) => `<span class="dz-pts">${esc(text)}</span>`;

/** Карточка задания: номер, текст, бейдж балла справа, ниже — содержимое */
export const taskCard = (n: number, title: string, body: string, points?: string) =>
  `<div class="dz-card">${numberBadge(n)}<p class="dz-q">${esc(title)}</p>${points ? pointsBadge(points) : "<span></span>"}${body}</div>`;

/** Заголовок раздела с золотой линией до края */
export const section = (text: string) => `<p class="dz-section">${esc(text)}</p>`;

/** Итоговый балл: тёмный блок с пустым окошком «___ / N» и спокойная подсказка рядом */
export const totalBox = (label: string, max: number, hint?: { svg: string; title: string; text: string }) =>
  `<div class="dz-row"><div class="dz-total"><b>${esc(label)}</b><span>___ / ${max}</span></div>${
    hint ? `<div class="dz-hint">${icon(hint.svg, 22)}<p><b>${esc(hint.title)}</b>${esc(hint.text)}</p></div>` : ""
  }</div>`;

/** Лавровая веточка для нижней полосы (простые фигуры; mirror — для правой стороны) */
const laurel = (mirror = false) =>
  `<svg width="30" height="18" viewBox="0 0 30 18" aria-hidden="true"${mirror ? ' style="transform:scaleX(-1)"' : ""}>
<path d="M2 15 C10 15 20 11 28 3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
${[
  [8, 13.6, -25],
  [14, 11.6, -35],
  [20, 8.6, -45],
  [25, 5, -55],
]
  .map(
    ([x, y, r]) =>
      `<ellipse cx="${x}" cy="${y - 2.6}" rx="3.2" ry="1.4" transform="rotate(${r} ${x} ${y - 2.6})" fill="currentColor"/><ellipse cx="${x + 1.6}" cy="${y + 1.4}" rx="3.2" ry="1.4" transform="rotate(${r + 50} ${x + 1.6} ${y + 1.4})" fill="currentColor" opacity=".7"/>`,
  )
  .join("")}
</svg>`;

/** Нижняя полоса с девизом */
export const footerBand = (motto: string) => `<div class="dz-footer">${laurel()}<p>${esc(motto)}</p>${laurel(true)}</div>`;

/** Новая страница (на экране — пунктир, при печати — разрыв) */
export const pageBreak = () => `<div class="dz-break"></div>`;

/** Лист целиком: стили темы + содержимое */
export const sheet = (t: Theme, body: string) => `<style>${themeCss(t)}</style><div class="dz">${body}</div>`;

/** Отдельная страница для печати и «Сохранить как PDF» */
export const printPage = (title: string, html: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>@page { size: A4 portrait; margin: 11mm 12mm; } body { margin: 0; }</style>
</head><body>${html}</body></html>`;
