// Свои иллюстрации (SVG) для PPTX превращаем в PNG: старый PowerPoint SVG не открывает.
// В браузере — через canvas, в скрипте sample-pptx — через resvg.

/** Сторона PNG по длинному краю: чётко и на весь слайд, а файл не раздувается */
export const ILLUSTRATION_PX = 1200;

export interface Picture {
  /** "image/png;base64,…" — как ждёт pptxgenjs в addImage({ data }) */
  data: string;
  w: number;
  h: number;
}

export type LoadIllustration = (url: string) => Promise<Picture>;

export const illustrationInBrowser: LoadIllustration = async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = ILLUSTRATION_PX / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
  return { data: canvas.toDataURL("image/png").replace(/^data:/, ""), w, h };
};
