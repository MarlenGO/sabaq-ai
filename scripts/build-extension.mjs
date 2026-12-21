// Собирает расширение для браузера в папке extension/:
//   panel.js — код боковой панели (extension/src/panel.ts + общий код сайта: PPTX, шаблоны) одним файлом;
//   icons/  — значки из логотипа.
// Запуск после правок в extension/src или в коде слайдов: node scripts/build-extension.mjs
// Готовые файлы лежат в git: ZIP для учителя собирает /api/extension прямо из папки extension/.
import fs from "node:fs";
import { build } from "esbuild";
import { Resvg } from "@resvg/resvg-js";

await build({
  entryPoints: ["extension/src/panel.ts"],
  outfile: "extension/panel.js",
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "chrome114",
  minify: true,
  legalComments: "none",
  // Путь @/… берётся из tsconfig.json, как у Next.js
  tsconfig: "tsconfig.json",
  logLevel: "info",
});

// Значок — тот же, что у сайта (scripts/make-icons.mjs): книга на зелёном квадрате
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#2e6a4f"/>
  <path d="M6.5 10.5c3-.9 6-.6 8.5 1.1v11.4c-2.5-1.7-5.5-2-8.5-1.1z" fill="#ffffff"/>
  <path d="M25.5 10.5c-3-.9-6-.6-8.5 1.1v11.4c2.5-1.7 5.5-2 8.5-1.1z" fill="#ffffff" fill-opacity="0.75"/></svg>`;
fs.mkdirSync("extension/icons", { recursive: true });
for (const size of [16, 32, 48, 128]) {
  fs.writeFileSync(`extension/icons/icon-${size}.png`, new Resvg(icon, { fitTo: { mode: "width", value: size } }).render().asPng());
}
console.log("ok: extension/panel.js, extension/icons/");
