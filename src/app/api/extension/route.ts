import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { apiError } from "@/lib/api-errors";
import { currentUser } from "@/lib/auth";

// GET /api/extension — ZIP с расширением для Chrome/Edge («Баптаулар» → «Кеңейтімді жүктеу»).
// Файлы — из папки extension/ (собирает scripts/build-extension.mjs), исходники src/ не кладём.
// Адрес сайта вписываем при скачивании: в config.js (куда слать запросы) и в manifest.json
// (разрешение расширению обращаться к этому сайту). Так один код работает и локально, и на Vercel.
const DIR = path.join(process.cwd(), "extension");

async function filesOf(dir: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(path.join(dir, prefix), { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const name = path.posix.join(prefix, entry.name);
      if (entry.isDirectory()) return entry.name === "src" ? [] : filesOf(dir, name);
      return [name];
    }),
  );
  return nested.flat();
}

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user) return apiError("unauthorized", 401);

  const site = new URL(request.url);
  const origin = site.origin;
  // В разрешении порт не пишут: http://localhost/* подходит к любому порту
  const hostPattern = `${site.protocol}//${site.hostname}/*`;

  const zip = new JSZip();
  const folder = zip.folder("sabaq-extension")!;
  for (const name of await filesOf(DIR)) {
    const bytes = await readFile(path.join(DIR, name));
    if (name === "manifest.json") folder.file(name, bytes.toString("utf8").replace("__ORIGIN__/*", hostPattern));
    else folder.file(name, bytes);
  }
  folder.file("config.js", `self.SABAQ_ORIGIN = ${JSON.stringify(origin)};\n`);

  const body = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return new Response(body as BodyInit, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="sabaq-extension.zip"',
      "Cache-Control": "no-store",
    },
  });
}
