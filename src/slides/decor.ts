import type { TopicPackage } from "@/types/topic-package";
import { searchIllustrations } from "@/lib/illustrations";
import { illustrationUrl } from "@/lib/illustration-url";
import { illustrations } from "@/data/illustrations";

// Иллюстрации-украшения: кроме слайдов «текст + рисунок» картинки из своей
// библиотеки встают на титул, сбоку от короткого текста, к каждому примеру
// и бледным фоном. Ничего не храним — подбор считается при раскладке
// по теме урока, одинаково для превью и PPTX. Картинки не повторяются
// (и не повторяют то, что учитель или подбор уже поставили на слайды с рисунком).

/**
 * Взять картинку для места key. Один и тот же key всегда даёт одну и ту же
 * картинку — раскладка слайда может считаться несколько раз.
 * query — свой запрос (пример темы); без него — лучшие картинки по теме урока.
 */
export interface Art {
  (key: string): string | undefined;
  /** По картинке на каждый запрос (примеры темы) — или ничего, если хоть к одному не нашлось */
  each(key: string, queries: string[]): string[] | undefined;
}

const noArt: Art = Object.assign(() => undefined, { each: () => undefined });

export function decorFor(pkg: TopicPackage, taken: (string | undefined)[]): Art {
  if (pkg.decor === false) return noArt;
  const used = new Set(taken.filter(Boolean));
  const memo = new Map<string, string | undefined>();
  const subject = pkg.subject;
  let pool: string[] | null = null;
  // Для примера — только по английскому запросу (2–4 точных слова), только совпадение
  // названия или ключевого слова и не общая сценка: иначе к «поезду на магнитной подушке»
  // встаёт что попало (по казахскому тексту «электр» цепляет «электрон»)
  const exact = (query: string) => searchIllustrations(query, { subject, limit: 8, min: 3 }).filter((i) => !i.scene).map((i) => illustrationUrl(i.id));
  // По теме урока, потом по примерам, потом общие сценки предмета
  const topicPool = () =>
    (pool ??= [
      ...new Set(
        [
          ...searchIllustrations(pkg.topic, { subject, limit: 12 }).map((i) => illustrationUrl(i.id)),
          ...pkg.examples.flatMap((e) => exact(e.imageQuery).slice(0, 2)),
          ...illustrations.filter((i) => i.subjects[0] === subject && i.scene).map((i) => illustrationUrl(i.id)),
        ],
      ),
    ]);
  const one = (key: string) => {
    if (memo.has(key)) return memo.get(key);
    const url = topicPool().find((u) => !used.has(u));
    if (url) used.add(url);
    memo.set(key, url);
    return url;
  };
  const many = new Map<string, string[] | undefined>();
  const each = (key: string, queries: string[]) => {
    if (many.has(key)) return many.get(key);
    const mine = new Set<string>();
    const urls = queries.map((q) => {
      const url = exact(q).find((u) => !used.has(u) && !mine.has(u));
      if (url) mine.add(url);
      return url;
    });
    const all = urls.every(Boolean) ? (urls as string[]) : undefined;
    if (all) all.forEach((u) => used.add(u));
    many.set(key, all);
    return all;
  };
  return Object.assign(one, { each });
}
