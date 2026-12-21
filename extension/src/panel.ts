// Боковая панель расширения Sabaq AI (Chrome/Edge). Три вкладки: ҚМЖ, Презентация, Тарих.
// Работает через API сайта с токеном учителя (вход один раз, токен — в chrome.storage).
// Документы и презентации записываются в те же «Тарих» и «Менің құжаттарым», что и на сайте.
// Сборка: node scripts/build-extension.mjs → extension/panel.js (этот файл в ZIP не идёт).
import PptxGenJS from "pptxgenjs";
import { kk } from "@/i18n/kk";
import { subjectSchema, deckTypeSchema, type DeckType, type Subject, type TopicPackage } from "@/types/topic-package";
import type { KmzhAi, KmzhDoc } from "@/lib/kmzh/schema";
import { buildPptx, pptxBytes, pptxFileName } from "@/slides/export-pptx";
import { rasterizeInBrowser } from "@/slides/icons";
import { templateOf } from "@/slides/templates";
import { illustrationInBrowser, type LoadIllustration } from "@/slides/illustration-png";

// ——— Окружение расширения ———

declare const chrome: {
  storage: { local: { get(keys: string[]): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void>; remove(keys: string[]): Promise<void> } };
  tabs: { create(props: { url: string }): void };
};
/** Адрес сайта — его вписывает в config.js сервер, когда собирает ZIP */
const ORIGIN = String((globalThis as { SABAQ_ORIGIN?: string }).SABAQ_ORIGIN ?? "").replace(/\/$/, "");

const grades = [6, 7, 8, 9, 10, 11];
const docNames: Record<string, string> = { kmzh: "ҚМЖ", test: "Тест", bzhb: "БЖБ", pisa: "PISA", worksheet: "Жұмыс парағы" };
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

interface Saved {
  token?: string;
  name?: string;
  tab?: Tab;
  subject?: Subject;
  grade?: number;
  language?: "kk" | "ru";
}
type Tab = "kmzh" | "deck" | "history";
let saved: Saved = {};

const store = (patch: Partial<Saved>) => {
  saved = { ...saved, ...patch };
  return chrome.storage.local.set(patch);
};

// ——— Запросы к сайту ———

class Fail extends Error {}

async function api(path: string, init: { method?: string; body?: unknown } = {}) {
  const response = await fetch(`${ORIGIN}${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: {
      ...(saved.token ? { Authorization: `Bearer ${saved.token}` } : {}),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  }).catch(() => null);
  if (!response) throw new Fail(kk.common.netError);
  if (response.status === 401 && saved.token) {
    // Сессию закрыли (сменили пароль, вышли везде) — снова на вход
    await chrome.storage.local.remove(["token", "name"]);
    saved = { ...saved, token: undefined, name: undefined };
    render();
    throw new Fail(kk.errors.unauthorized);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Fail(data?.error ?? kk.errors.unknown);
  }
  return response;
}

const json = async <T>(path: string, init?: { method?: string; body?: unknown }) => (await (await api(path, init)).json()) as T;

function download(bytes: BlobPart, type: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const safeName = (text: string) => text.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Sabaq";
const openSite = (path = "/") => chrome.tabs.create({ url: `${ORIGIN}${path}` });

// ——— Скачивание: ҚМЖ в Word и презентация в PPTX ———

/** ҚМЖ = ответ AI + поля учителя; Word собирает сервер по шаблону (тот же, что на сайте) */
async function downloadKmzh(ai: KmzhAi, f: { topic: string; grade: number; section?: string; objective?: string; teacher?: string; date?: string; textbook?: string }) {
  const doc: KmzhDoc = {
    ...ai,
    teacher_name: f.teacher?.trim() || saved.name || "",
    date: f.date?.trim() ?? "",
    grade: String(f.grade),
    topic: f.topic,
    section: f.section?.trim() || ai.section,
    learning_objective: f.objective?.trim() || ai.learning_objective,
    textbook_ref: f.textbook?.trim() ?? "",
  };
  const response = await api("/api/documents", { body: { word: doc } });
  download(await response.arrayBuffer(), DOCX, `ҚМЖ — ${safeName(f.topic)}.docx`);
}

// Свои иллюстрации лежат на сайте: берём файл запросом (расширению можно) и рисуем через canvas
const loadIllustration: LoadIllustration = async (url) => {
  const blob = await (await fetch(new URL(url, ORIGIN))).blob();
  const local = URL.createObjectURL(blob);
  try {
    return await illustrationInBrowser(local);
  } finally {
    URL.revokeObjectURL(local);
  }
};

async function downloadLesson(id: string) {
  const pkg = await json<TopicPackage>(`/api/lessons/${encodeURIComponent(id)}`);
  const pptx = await buildPptx(PptxGenJS, pkg, rasterizeInBrowser, undefined, loadIllustration);
  download((await pptxBytes(pptx)) as BlobPart, PPTX, pptxFileName(pkg.topic));
  // Как на сайте: скачанный PPTX попадает в «Тарих»
  api("/api/activity", { body: { type: "pptx", lessonId: id, templateId: templateOf(pkg).id } }).catch(() => {});
}

// ——— Мини-разметка ———

type Child = Node | string | false | null | undefined;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    else if (key === "className") el.className = String(value);
    else if (key in el && typeof value !== "string") (el as unknown as Record<string, unknown>)[key] = value;
    else el.setAttribute(key, String(value));
  }
  for (const child of children) if (child) el.append(child);
  return el;
}

// Логотип — тот же значок, что у расширения: книга на зелёном квадрате
const logo = () => h("img", { className: "logo", src: "icons/icon-128.png", alt: "" });
const field = (label: string, control: Node, hint?: string) =>
  h("label", { className: "field" }, h("span", { className: "label" }, label, hint && h("span", { className: "hint" }, ` ${hint}`)), control);

/** Переключатель-сегменты; onPick вызывается с выбранным значением */
function segments<T extends string | number>(options: { value: T; label: string }[], value: T, onPick: (v: T) => void) {
  const box = h("div", { className: "seg", role: "radiogroup" });
  const paint = (current: T) => {
    box.replaceChildren(
      ...options.map((o) =>
        h("button", { type: "button", role: "radio", "aria-checked": String(o.value === current), className: o.value === current ? "on" : "", onclick: () => { paint(o.value); onPick(o.value); } }, o.label),
      ),
    );
  };
  paint(value);
  return box;
}

function select<T extends string>(options: { value: T; label: string }[], value: T, onPick: (v: T) => void) {
  const el = h("select", { className: "input", onchange: () => onPick(el.value as T) }, ...options.map((o) => h("option", { value: o.value, selected: o.value === value }, o.label)));
  return el;
}

const subjectOptions = subjectSchema.options.map((s) => ({ value: s, label: kk.subjects[s] }));
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** Кнопка с ожиданием: пока идёт работа — крутится и не нажимается, ошибка — под кнопкой */
function runButton(label: string, busyLabel: string, work: () => Promise<Node | void>) {
  const status = h("div", { className: "status", role: "status" });
  const button = h("button", { type: "submit", className: "primary" }, label) as HTMLButtonElement;
  const run = async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.replaceChildren(h("span", { className: "spinner" }), busyLabel);
    status.replaceChildren();
    try {
      const done = await work();
      if (done) status.replaceChildren(done);
    } catch (error) {
      status.replaceChildren(h("p", { className: "error" }, error instanceof Fail ? error.message : kk.errors.unknown));
    } finally {
      button.disabled = false;
      button.replaceChildren(label);
    }
  };
  return { button, status, run };
}

const doneCard = (title: string, detail: string, open: () => void) =>
  h("div", { className: "done" }, h("span", { className: "check", "aria-hidden": "true" }, "✓"), h("div", { className: "grow" }, h("b", {}, title), h("div", { className: "muted" }, detail)), h("button", { type: "button", className: "link", onclick: open }, "Сайтта ашу"));

// ——— Экраны ———

const root = document.getElementById("app")!;

function loginScreen() {
  const loginInput = h("input", { className: "input", autocomplete: "username", required: true }) as HTMLInputElement;
  const passwordInput = h("input", { className: "input", type: "password", autocomplete: "current-password", required: true }) as HTMLInputElement;
  const { button, status, run } = runButton("Кіру", "Кіру…", async () => {
    const result = await json<{ token: string; name: string }>("/api/ext/login", { body: { login: loginInput.value, password: passwordInput.value } });
    await store({ token: result.token, name: result.name });
    render();
  });
  return h(
    "form",
    { className: "login", onsubmit: (e: Event) => { e.preventDefault(); run(); } },
    h("div", { className: "brand" }, logo(), h("h1", {}, "Sabaq AI")),
    field("Логин", loginInput),
    field("Құпиясөз", passwordInput),
    button,
    status,
    h("p", { className: "muted center" }, "Сайттағы логин мен құпиясөз"),
  );
}

function header() {
  const menu = h(
    "div",
    { className: "menu", hidden: true },
    h("div", { className: "menu-name" }, saved.name ?? ""),
    h("button", { type: "button", onclick: () => openSite("/") }, "Сайтты ашу"),
    h("button", {
      type: "button",
      className: "danger",
      onclick: async () => {
        await api("/api/ext/logout", { method: "POST" }).catch(() => {});
        await chrome.storage.local.remove(["token", "name"]);
        saved = { ...saved, token: undefined, name: undefined };
        render();
      },
    }, "Шығу"),
  );
  const avatar = h("button", { type: "button", className: "avatar", title: saved.name, "aria-label": saved.name, onclick: () => (menu.hidden = !menu.hidden) }, initials(saved.name ?? ""));
  const wrap = h("div", { className: "menu-wrap" }, avatar, menu);
  // Нажатие мимо меню закрывает его
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target as Node)) menu.hidden = true;
  });
  return h("header", {}, logo(), h("b", {}, "Sabaq AI"), h("div", { className: "spacer" }), wrap);
}

function kmzhForm() {
  const f = { subject: saved.subject ?? "physics", topic: "", grade: saved.grade ?? 7, language: saved.language ?? "kk", section: "", objective: "", taskCount: 3 as 3 | 4, structure: "groups" as "groups" | "levels" };
  const topic = h("input", { className: "input", required: true, minlength: 2, placeholder: "Мысалы: Ньютонның екінші заңы", oninput: () => (f.topic = topic.value) }) as HTMLInputElement;
  const section = h("input", { className: "input", placeholder: "AI өзі ұсынады", oninput: () => (f.section = section.value) }) as HTMLInputElement;
  const objective = h("textarea", { className: "input", rows: 2, placeholder: "AI өзі ұсынады", oninput: () => (f.objective = objective.value) }) as HTMLTextAreaElement;
  const tasks = field("Тапсырмалар саны", segments([{ value: 3, label: "3" }, { value: 4, label: "4" }], 3, (v) => (f.taskCount = v as 3 | 4)));

  const { button, status, run } = runButton("ҚМЖ жасау", "ҚМЖ жазылуда…", async () => {
    store({ subject: f.subject, grade: f.grade, language: f.language });
    const result = await json<{ data: KmzhAi; docId: string | null }>("/api/documents", {
      body: { kind: "kmzh", subject: f.subject, topic: f.topic.trim(), grade: f.grade, language: f.language, section: f.section, objective: f.objective, taskCount: f.taskCount, structure: f.structure },
    });
    await downloadKmzh(result.data, f);
    const sitePath = `/subject/${f.subject}/doc-kmzh${result.docId ? `?doc=${result.docId}` : ""}`;
    return doneCard("Дайын!", "Word файлы жүктелді", () => openSite(sitePath));
  });

  return h(
    "form",
    { className: "form", onsubmit: (e: Event) => { e.preventDefault(); if (f.topic.trim().length >= 2) run(); } },
    field("Пән", select(subjectOptions, f.subject, (v) => (f.subject = v))),
    field("Тақырып", topic),
    field("Сынып", segments(grades.map((g) => ({ value: g, label: String(g) })), f.grade, (v) => (f.grade = v))),
    field("Тіл", segments([{ value: "kk", label: "Қазақша" }, { value: "ru", label: "Орысша" }], f.language, (v) => (f.language = v as "kk" | "ru"))),
    field("Бөлім", section, "(міндетті емес)"),
    field("Оқу мақсаты", objective, "(міндетті емес)"),
    field(
      "Тапсырмалар құрылымы",
      segments([{ value: "groups", label: "Топтық, жұптық" }, { value: "levels", label: "A / B / C" }], f.structure, (v) => {
        f.structure = v as "groups" | "levels";
        tasks.hidden = v === "levels";
      }),
    ),
    tasks,
    button,
    h("p", { className: "muted" }, "Әдетте 20–60 секунд. Панельді жаппаңыз."),
    status,
  );
}

function deckForm() {
  const f = { subject: saved.subject ?? "physics", topic: "", grade: saved.grade ?? 7, language: saved.language ?? "kk", deckType: "lesson" as DeckType };
  const topic = h("input", { className: "input", required: true, minlength: 2, placeholder: "Мысалы: Жылу берілу түрлері", oninput: () => (f.topic = topic.value) }) as HTMLInputElement;
  const deckOptions = deckTypeSchema.options.map((d) => ({ value: d, label: kk.deckTypes[d].name }));

  const { button, status, run } = runButton("Презентация жасау", "Презентация жасалуда…", async () => {
    store({ subject: f.subject, grade: f.grade, language: f.language });
    const { id } = await json<{ id: string }>("/api/lessons", {
      body: { topic: f.topic.trim(), grade: f.grade, language: f.language, subject: f.subject, deckType: f.deckType, mode: "ai" },
    });
    await downloadLesson(id);
    return doneCard("Дайын!", "PPTX файлы жүктелді", () => openSite(`/lesson/${id}?tab=slides`));
  });

  return h(
    "form",
    { className: "form", onsubmit: (e: Event) => { e.preventDefault(); if (f.topic.trim().length >= 2) run(); } },
    field("Пән", select(subjectOptions, f.subject, (v) => (f.subject = v))),
    field("Тақырып", topic),
    field("Тіл", segments([{ value: "kk", label: "Қазақша" }, { value: "ru", label: "Орысша" }], f.language, (v) => (f.language = v as "kk" | "ru"))),
    field("Сынып", segments(grades.map((g) => ({ value: g, label: String(g) })), f.grade, (v) => (f.grade = v))),
    field("Түрі", select(deckOptions, f.deckType, (v) => (f.deckType = v))),
    button,
    status,
  );
}

interface HistoryItem {
  type: "document" | "lesson";
  id: string;
  kind: string;
  subject: Subject;
  topic: string;
  grade: number;
  at: string;
}

const date = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
};

function historyList() {
  const box = h("div", { className: "history" }, h("div", { className: "skeleton" }), h("div", { className: "skeleton" }), h("div", { className: "skeleton" }));
  json<{ items: HistoryItem[] }>("/api/ext/history")
    .then(({ items }) => {
      if (items.length === 0) {
        box.replaceChildren(h("p", { className: "muted center pad" }, "Әзірге бос. ҚМЖ немесе презентация жасап көріңіз."));
        return;
      }
      box.replaceChildren(h("div", { className: "sheet" }, ...items.map(historyRow)), h("button", { type: "button", className: "link center-link", onclick: () => openSite("/history") }, "Сайттағы толық тарих"));
    })
    .catch((error) => box.replaceChildren(h("p", { className: "error pad" }, error instanceof Fail ? error.message : kk.errors.unknown)));
  return box;
}

function historyRow(item: HistoryItem) {
  const isLesson = item.type === "lesson";
  const name = isLesson ? kk.deckTypes[item.kind as DeckType]?.name ?? "Презентация" : (docNames[item.kind] ?? item.kind);
  const sitePath = isLesson ? `/lesson/${item.id}?tab=slides` : `/subject/${item.subject}/doc-${item.kind}?doc=${item.id}`;
  // В расширении скачиваются ҚМЖ и презентации; остальные документы открываются на сайте
  const canDownload = isLesson || item.kind === "kmzh";
  const action = h("button", { type: "button", className: "icon-btn", title: canDownload ? "Жүктеу" : "Сайтта ашу", "aria-label": canDownload ? "Жүктеу" : "Сайтта ашу" }, canDownload ? "↓" : "↗");
  action.addEventListener("click", async () => {
    if (!canDownload) return openSite(sitePath);
    if (action.classList.contains("busy")) return;
    action.classList.add("busy");
    action.replaceChildren(h("span", { className: "spinner dark" }));
    try {
      if (isLesson) await downloadLesson(item.id);
      else {
        const doc = await json<{ fields: { topic: string; grade: number; section?: string; objective?: string; teacher?: string; date?: string; textbook?: string }; content: KmzhAi }>(`/api/documents/${encodeURIComponent(item.id)}`);
        await downloadKmzh(doc.content, doc.fields);
      }
    } catch (error) {
      alert(error instanceof Fail ? error.message : kk.errors.unknown);
    } finally {
      action.classList.remove("busy");
      action.replaceChildren("↓");
    }
  });
  return h(
    "div",
    { className: "row" },
    h("span", { className: `kind ${isLesson ? "deck" : "doc"}`, "aria-hidden": "true" }, isLesson ? "▤" : "≡"),
    h("button", { type: "button", className: "row-main", title: "Сайтта ашу", onclick: () => openSite(sitePath) }, h("b", {}, item.topic), h("span", { className: "muted" }, `${name} · ${item.grade}-сынып · ${date(item.at)}`)),
    action,
  );
}

function mainScreen() {
  const tab = saved.tab ?? "kmzh";
  const body = h("main", {}, tab === "kmzh" ? kmzhForm() : tab === "deck" ? deckForm() : historyList());
  const tabs = segments(
    [
      { value: "kmzh", label: "ҚМЖ" },
      { value: "deck", label: "Презентация" },
      { value: "history", label: "Тарих" },
    ],
    tab,
    (next) => {
      store({ tab: next as Tab });
      body.replaceChildren(next === "kmzh" ? kmzhForm() : next === "deck" ? deckForm() : historyList());
    },
  );
  tabs.classList.add("tabs");
  return h("div", { className: "screen" }, header(), h("div", { className: "tabs-wrap" }, tabs), body);
}

function render() {
  if (!ORIGIN) {
    root.replaceChildren(h("p", { className: "error pad" }, "Кеңейтімді сайттағы «Баптаулар» бетінен қайта жүктеңіз."));
    return;
  }
  root.replaceChildren(saved.token ? mainScreen() : loginScreen());
}

chrome.storage.local.get(["token", "name", "tab", "subject", "grade", "language"]).then((items) => {
  saved = items as Saved;
  render();
});
