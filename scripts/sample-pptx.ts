// Пробные презентации без браузера: npm run sample:pptx
// Собирает PPTX из мокового пакета во всех стилях и во всех видах презентаций
// (урок, отчёт, доклад…) в папку data/samples/.
// Удобно проверять, как раскладка выглядит в настоящем PowerPoint.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import PptxGenJS from "pptxgenjs";
import { newtonFirstLaw7 } from "../src/data/mock-packages/newton-first-law-7";
import { buildPptx, pptxBytes } from "../src/slides/export-pptx";
import { ICON_PX, type Rasterize } from "../src/slides/icons";
import { ILLUSTRATION_PX, type LoadIllustration } from "../src/slides/illustration-png";
import { lookOrder, templateOf } from "../src/slides/templates";
import { deckTypeOrder } from "../src/slides/structures";

const outDir = path.join(process.cwd(), "data", "samples");

// В браузере иконки рисует canvas, а в Node — библиотека resvg
const rasterize: Rasterize = async (svg) => {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: ICON_PX } }).render().asPng();
  return `image/png;base64,${Buffer.from(png).toString("base64")}`;
};

// Свои иллюстрации: SVG из public/ → PNG тем же resvg
const loadIllustration: LoadIllustration = async (url) => {
  const svg = await readFile(path.join(process.cwd(), "public", url));
  const image = new Resvg(svg, { fitTo: { mode: "width", value: ILLUSTRATION_PX } }).render();
  return { data: `image/png;base64,${Buffer.from(image.asPng()).toString("base64")}`, w: image.width, h: image.height };
};

async function main() {
  await mkdir(outDir, { recursive: true });
  // Каждый дизайн — в каждом виде презентации
  for (const look of lookOrder) {
    for (const deckType of deckTypeOrder) {
      const pkg = { ...newtonFirstLaw7, deckType, look };
      const file = path.join(outDir, `${look}-${deckType}.pptx`);
      const pptx = await buildPptx(PptxGenJS, pkg, rasterize, templateOf(pkg), loadIllustration);
      await writeFile(file, await pptxBytes(pptx));
      console.log("✓", file);
    }
  }
}

main();
