import type { Subject } from "@/types/topic-package";
import { illustrations, type Illustration } from "@/data/illustrations";

// Поиск по своей библиотеке иллюстраций (SVG в public/illustrations/).
// Работает и на сервере (подбор картинок при создании урока), и в браузере
// (окно выбора картинки) — без запросов в интернет.
//
// Как считаем: слова запроса сравниваем со словами тегов. Казахские и русские
// слова меняют окончания (магнит → магниттің, магнитное), поэтому слово
// совпадает, если одно начинается с другого (не короче 4 букв).
// Предмет урока — только подсказка: микроскоп годится и для биологии,
// и для оптики в физике, поэтому чужой предмет картинку не отсекает.

export { illustrationUrl, isIllustration } from "@/lib/illustration-url";

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/ё/g, "е")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3);

// Слишком общие слова: из-за них картинка подходила бы к любой теме
const STOP = new Set([
  "және", "мен", "бен", "пен", "деген", "туралы", "қалай", "кезде", "сабақ", "тақырып",
  "для", "или", "это", "как", "что", "при", "урок", "тема", "and", "the", "with", "for", "of",
]);

const same = (a: string, b: string) => {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 4 && long.startsWith(short);
};

interface Indexed {
  item: Illustration;
  strong: string[]; // название и ключевые слова
  weak: string[]; // темы уроков и описание
  phrases: string[]; // темы уроков целиком: «атомның құрылысы»
}

let index: Indexed[] | null = null;
const indexed = () =>
  (index ??= illustrations.map((item) => ({
    item,
    strong: [
      ...words(item.title.kk),
      ...words(item.title.ru),
      ...item.keywords.kk.flatMap(words),
      ...item.keywords.ru.flatMap(words),
      ...item.keywords.en.flatMap(words),
    ],
    weak: [
      ...item.topics.kk.flatMap(words),
      ...item.topics.ru.flatMap(words),
      ...words(item.description.kk),
      ...words(item.description.ru),
    ],
    phrases: [...item.topics.kk, ...item.topics.ru].map((t) => words(t).join(" ")),
  })));

/** Очки совпадения: 0 — картинка к запросу не подходит */
function score({ item, strong, weak, phrases }: Indexed, query: string[], subject?: Subject) {
  let points = 0;
  // Тема урока совпала с темой картинки целиком — лучший признак
  const text = query.join(" ");
  if (phrases.some((p) => p.includes(" ") && text.includes(p))) points += 4;
  for (const q of query) {
    if (strong.some((w) => same(w, q))) points += 3;
    else if (weak.some((w) => same(w, q))) points += 1;
  }
  if (points === 0) return 0;
  // Предмет — только при равенстве: свой предмет чуть выше
  if (subject && item.subjects[0] === subject) points += 1.5;
  else if (subject && item.subjects.includes(subject)) points += 0.75;
  return points;
}

/** Лучшие иллюстрации по словам запроса (на любом из трёх языков) */
/** min — сколько очков нужно, чтобы картинка подошла (3 = совпало название или ключевое слово) */
export function searchIllustrations(query: string, { subject, limit = 60, min = 0 }: { subject?: Subject; limit?: number; min?: number } = {}) {
  const q = [...new Set(words(query).filter((w) => !STOP.has(w)))];
  if (q.length === 0) {
    // Пустой запрос — все картинки, сначала по предмету
    return illustrations
      .filter((i) => !subject || i.subjects.includes(subject))
      .concat(subject ? illustrations.filter((i) => !i.subjects.includes(subject)) : [])
      .slice(0, limit);
  }
  return indexed()
    .map((entry) => ({ entry, points: score(entry, q, subject) }))
    .filter((r) => r.points > 0 && r.points >= min)
    .sort((a, b) => b.points - a.points)
    .slice(0, limit)
    .map((r) => r.entry.item);
}

/**
 * Картинки для нескольких мест на слайдах сразу, без повторов.
 * Для каждого места — свой запрос (пример из темы); если по нему ничего нет,
 * берём картинку по теме урока, а потом общую сцену предмета.
 */
export function pickIllustrations(queries: string[], topic: string, subject: Subject): (Illustration | null)[] {
  const used = new Set<string>();
  const take = (list: Illustration[]) => {
    const found = list.find((i) => !used.has(i.id)) ?? null;
    if (found) used.add(found.id);
    return found;
  };
  const byTopic = searchIllustrations(topic, { subject });
  const scenes = illustrations.filter((i) => i.subjects[0] === subject && i.scene);
  return queries.map(
    (query) => take(searchIllustrations(`${query} ${topic}`, { subject })) ?? take(byTopic) ?? take(scenes),
  );
}

/**
 * Одна картинка, которая точно про тему: совпало название, ключевое слово или тема
 * картинки целиком. Слабые совпадения («бірінші», «заңы») не считаем — лучше без
 * картинки, чем с чужой. Для баннера дизайнерского листа.
 */
export function exactIllustration(query: string, subject?: Subject): Illustration | undefined {
  const q = [...new Set(words(query).filter((w) => !STOP.has(w)))];
  if (q.length === 0) return undefined;
  const text = q.join(" ");
  return indexed()
    .filter(({ item }) => !item.scene && (!subject || item.subjects.includes(subject)))
    .map(({ item, strong, phrases }) => ({
      item,
      points: (phrases.some((p) => p.includes(" ") && text.includes(p)) ? 4 : 0) + q.filter((w) => strong.some((s) => same(s, w))).length * 3,
    }))
    .filter((r) => r.points > 0)
    .sort((a, b) => b.points - a.points)[0]?.item;
}
