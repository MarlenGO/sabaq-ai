import type { TopicPackage } from "@/types/topic-package";
import { pickIllustrations } from "@/lib/illustrations";
import { illustrationUrl, isIllustration } from "@/lib/illustration-url";
import { illustrations } from "@/data/illustrations";
import { isDataSlide, slideData, structureOf } from "@/slides/structures";

// Картинки на слайды сами: для слайдов «текст + рисунок» и «большой рисунок»
// берём иллюстрации из своей библиотеки (public/illustrations/, каталог
// data/illustrations.ts). Интернет-фото сюда не подставляем — только свои
// рисунки; Wikimedia учитель может выбрать сам в окне «Сурет қосу».
// Запрос — пример темы (его текст и английский imageQuery) + сама тема.
// Ничего не подошло — остаётся место под картинку.
export async function fillSlideImages(lesson: TopicPackage): Promise<TopicPackage> {
  const slots = structureOf(lesson).filter(
    (s) => isDataSlide(s) && (s.kind === "text-image" || s.kind === "big-image") && !hasImage(lesson, s.id),
  );
  if (slots.length === 0) return lesson;

  const queries = slots.map((_, i) => {
    const example = lesson.examples[i];
    return example ? `${example.imageQuery} ${example.text}` : "";
  });
  const found = pickIllustrations(queries, lesson.topic, lesson.subject);

  const deck = { ...lesson.deck };
  slots.forEach((spec, i) => {
    const picture = found[i];
    if (!picture || !isDataSlide(spec)) return;
    if (spec.kind !== "text-image" && spec.kind !== "big-image") return;
    deck[spec.id] = { ...slideData(lesson, spec), image: { url: illustrationUrl(picture.id) } };
  });
  return { ...lesson, deck };
}

// Своя иллюстрация, которой нет в каталоге (старый кэш, выдумка AI), — считается пустым местом
const known = new Set(illustrations.map((i) => illustrationUrl(i.id)));
const hasImage = (lesson: TopicPackage, id: string) => {
  const url = (lesson.deck?.[id] as { image?: { url?: string } } | undefined)?.image?.url;
  return Boolean(url) && (!isIllustration(url) || known.has(url!));
};
