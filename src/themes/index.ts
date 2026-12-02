// Темы оформления материалов: «Қарапайым» (как было) и «Дизайнерлік».
// Тема — только набор токенов (цвета, шрифты, радиусы, тени). Компоненты
// (баннер, карточка задания, номер-значок…) берут значения отсюда, поэтому
// новая тема = ещё один объект в `themes`, без правок в вёрстке.
// Пока тема работает в документе «Тест» (documents/designer/).

export const themeIds = ["simple", "designer"] as const;
export type ThemeId = (typeof themeIds)[number];

export interface Theme {
  colors: {
    /** Основной тёмный: баннер, номера, нижняя полоса */
    primary: string;
    /** Второй основной (сине-зелёный): буквы вариантов, тонкие детали */
    primary2: string;
    /** Акцент (золото): подзаголовок, бейджи, линия под баннером */
    accent: string;
    /** Бледный акцент: фон подсказок и бейджей */
    accentSoft: string;
    /** Фон выделенных блоков */
    tint: string;
    /** Карточки */
    card: string;
    /** Основной текст и мелкие подписи */
    ink: string;
    muted: string;
    /** Тонкие рамки */
    line: string;
    /** Текст на тёмном */
    onPrimary: string;
  };
  fonts: {
    /** Заголовки с засечками. Только шрифты с ә ғ қ ң ө ұ ү һ і (Georgia — нельзя) */
    heading: string;
    body: string;
  };
  radius: { banner: string; card: string; chip: string };
  shadow: { card: string };
}

/** Тёмно-синий + сине-зелёный, золотой акцент, кремовые блоки — как готовый печатный лист */
const designer: Theme = {
  colors: {
    primary: "#17324d",
    primary2: "#1d6170",
    accent: "#c49a3a",
    accentSoft: "#f7efda",
    tint: "#eef4f5",
    card: "#ffffff",
    ink: "#1d2633",
    muted: "#5d6876",
    line: "#d7dde3",
    onPrimary: "#ffffff",
  },
  fonts: {
    heading: "Cambria, 'Times New Roman', serif",
    body: "Calibri, Arial, sans-serif",
  },
  radius: { banner: "14pt", card: "9pt", chip: "999px" },
  shadow: { card: "0 1pt 0 rgba(23, 50, 77, 0.06)" },
};

/** «simple» темы не имеет — это прежний вид без изменений */
export const themes: Record<Exclude<ThemeId, "simple">, Theme> = { designer };
