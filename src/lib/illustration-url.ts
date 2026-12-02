// Адрес своей иллюстрации: /illustrations/<id>.svg (файлы в public/illustrations/).
// Отдельно от каталога, чтобы слайды и PPTX не тянули весь каталог в браузер.

const ILLUSTRATION_PATH = /^\/illustrations\/[a-z0-9-]+\.svg$/;

export const illustrationUrl = (id: string) => `/illustrations/${id}.svg`;
export const isIllustration = (url: string | undefined): url is string => Boolean(url && ILLUSTRATION_PATH.test(url));
