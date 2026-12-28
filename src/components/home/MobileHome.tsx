"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Download, ExternalLink } from "lucide-static";
import { deckTypeIcon, docIcon } from "@/data/catalog";
import { useT } from "@/i18n/client";
import type { KmzhAi } from "@/lib/kmzh/schema";
import { subjectOrder } from "@/lib/labels";
import { downloadKmzh, downloadLesson, downloadSavedKmzh } from "@/lib/quick-files";
import { useStoredState } from "@/lib/stored-state";
import { useVoiceInput } from "@/lib/voice-input";
import type { DocKind } from "@/types/documents";
import { deckTypeSchema, type DeckType, type Language, type Subject } from "@/types/topic-package";
import { Button } from "@/components/ui/Button";
import { MicIcon, SparkleIcon } from "@/components/ui/Icons";
import { LucideIcon } from "@/components/ui/LucideIcon";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

type Tab = "kmzh" | "deck" | "history";

/** Помним между посещениями: вкладку, предмет, класс и язык */
const emptyChoice = { tab: "kmzh" as Tab, subject: "physics" as Subject, grade: 7, language: "kk" as Language };
const emptyFields = {
  topic: "",
  section: "",
  objective: "",
  structure: "groups" as "groups" | "levels",
  taskCount: "3" as "3" | "4",
  deckType: "lesson" as DeckType,
};
const grades = [6, 7, 8, 9, 10, 11];

/** Готовый файл: скачать ещё раз или открыть на странице */
interface Done {
  topic: string;
  href: string;
  download: () => Promise<void>;
}

// Главная: на телефоне — вкладки, как в расширении, на планшете и компьютере — сетка предметов
// (children). «Барлық пәндер» (/?all=1) показывает сетку и на телефоне.
export function HomeSwitch({ phone, children }: { phone: ReactNode; children: ReactNode }) {
  const all = useSearchParams().has("all");
  return (
    <>
      {!all && <div className="md:hidden">{phone}</div>}
      <div className={all ? "" : "hidden md:block"}>{children}</div>
    </>
  );
}

// Тот же интерфейс, что в боковой панели расширения (extension/src/panel.ts):
// ҚМЖ → Word, Презентация → PPTX, Тарих.
export function MobileHome({ teacher }: { teacher: string }) {
  const t = useT();
  const [choice, setChoice] = useStoredState("sabaq-mobile", emptyChoice);
  const [fields, setFields] = useState(emptyFields);
  const [busy, setBusy] = useState<"kmzh" | "deck" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const { tab, subject, grade, language } = choice;
  const isKmzh = tab === "kmzh";

  const pick = (patch: Partial<typeof emptyChoice>) => setChoice({ ...choice, ...patch });
  const update = (patch: Partial<typeof emptyFields>) => {
    setFields((old) => ({ ...old, ...patch }));
    setError(null);
  };
  const voice = useVoiceInput(language, (topic) => update({ topic }));
  const topic = fields.topic.trim();

  const submit = async () => {
    const kind = isKmzh ? "kmzh" : "deck";
    setBusy(kind);
    setError(null);
    setDone(null);
    try {
      const { section, objective, structure, deckType } = fields;
      const response = await fetch(isKmzh ? "/api/documents" : "/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isKmzh
            ? { kind, subject, topic, grade, language, section, objective, structure, taskCount: Number(fields.taskCount), teacher }
            : { subject, topic, grade, language, deckType, mode: "ai" },
        ),
      }).catch(() => null);
      const data = await response?.json().catch(() => null);
      if (!response?.ok || !(isKmzh ? data?.data : data?.id)) {
        setError(data?.error ?? t.form.netError);
        return;
      }
      const result: Done = isKmzh
        ? {
            topic,
            href: `/subject/${subject}/doc-kmzh${data.docId ? `?doc=${data.docId}` : ""}`,
            download: () => downloadKmzh(data.data as KmzhAi, { topic, grade, section, objective, teacher }),
          }
        : { topic, href: `/lesson/${data.id}?tab=slides`, download: () => downloadLesson(data.id) };
      // Сначала карточка «Дайын»: даже если файл не скачался, работа не потеряна
      setDone(result);
      await result.download().catch(() => setError(t.mobile.downloadError));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <SegmentedControl
        wide
        ariaLabel={t.mobile.sections}
        value={tab}
        onChange={(next) => {
          pick({ tab: next });
          // Результат относится к той вкладке, где его сделали; пока идёт работа — не трогаем
          if (!busy) {
            setDone(null);
            setError(null);
          }
        }}
        options={[
          { value: "kmzh", label: t.mobile.kmzh },
          { value: "deck", label: t.mobile.deck },
          { value: "history", label: t.nav.history },
        ]}
      />

      {tab === "history" ? (
        <HistoryTab />
      ) : (
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (topic.length >= 2 && !busy) submit();
          }}
        >
          <Field title={t.form.subject}>
            <select className={inputClass} value={subject} onChange={(e) => pick({ subject: e.target.value as Subject })}>
              {subjectOrder.map((id) => (
                <option key={id} value={id}>
                  {t.subjects[id]}
                </option>
              ))}
            </select>
          </Field>

          <Field title={t.mobile.topic}>
            <span className="relative block">
              <input
                value={fields.topic}
                onChange={(e) => update({ topic: e.target.value })}
                placeholder={isKmzh ? t.mobile.topicKmzh : t.mobile.topicDeck}
                enterKeyHint="done"
                className={`${inputClass} ${voice.supported ? "pr-13" : ""}`}
              />
              {voice.supported && (
                <button
                  type="button"
                  onClick={voice.listening ? voice.stop : voice.start}
                  aria-label={voice.listening ? t.form.voiceStop : t.form.voiceStart}
                  className={`absolute right-0.5 top-0.5 flex size-11 items-center justify-center rounded-lg ${
                    voice.listening ? "animate-pulse bg-red text-white" : "text-accent"
                  }`}
                >
                  <MicIcon />
                </button>
              )}
            </span>
          </Field>

          <Choice title={t.form.gradeLabel}>
            <SegmentedControl
              wide
              ariaLabel={t.form.gradeLabel}
              value={String(grade)}
              onChange={(value) => pick({ grade: Number(value) })}
              options={grades.map((n) => ({ value: String(n), label: String(n), ariaLabel: t.common.grade(n) }))}
            />
          </Choice>
          <Choice title={t.mobile.language}>
            <SegmentedControl
              wide
              ariaLabel={t.form.contentLanguage}
              value={language}
              onChange={(value) => pick({ language: value })}
              options={[
                { value: "kk", label: t.languages.kk },
                { value: "ru", label: t.languages.ru },
              ]}
            />
          </Choice>

          {isKmzh ? (
            <>
              <Field title={t.docs.section} hint={t.mobile.optional}>
                <input
                  value={fields.section}
                  onChange={(e) => update({ section: e.target.value })}
                  placeholder={t.mobile.aiSuggests}
                  className={inputClass}
                />
              </Field>
              <Field title={t.plan.objective} hint={t.mobile.optional}>
                <textarea
                  rows={2}
                  value={fields.objective}
                  onChange={(e) => update({ objective: e.target.value })}
                  placeholder={t.mobile.aiSuggests}
                  className={`${inputClass} py-3`}
                />
              </Field>
              <Choice title={t.mobile.structure}>
                <SegmentedControl
                  wide
                  ariaLabel={t.mobile.structure}
                  value={fields.structure}
                  onChange={(structure) => update({ structure })}
                  options={[
                    { value: "groups", label: t.mobile.groups },
                    { value: "levels", label: "A / B / C" },
                  ]}
                />
              </Choice>
              {/* У блоков A/B/C всегда три задания */}
              {fields.structure === "groups" && (
                <Choice title={t.docs.taskCount}>
                  <SegmentedControl
                    wide
                    ariaLabel={t.docs.taskCount}
                    value={fields.taskCount}
                    onChange={(taskCount) => update({ taskCount })}
                    options={[
                      { value: "3", label: "3" },
                      { value: "4", label: "4" },
                    ]}
                  />
                </Choice>
              )}
            </>
          ) : (
            <Field title={t.form.deckType}>
              <select className={inputClass} value={fields.deckType} onChange={(e) => update({ deckType: e.target.value as DeckType })}>
                {deckTypeSchema.options.map((id) => (
                  <option key={id} value={id}>
                    {t.deckTypes[id].name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Button type="submit" size="lg" disabled={topic.length < 2 || busy !== null}>
            <SparkleIcon className={busy ? "animate-spin" : ""} />
            {(busy ?? tab) === "kmzh" ? (busy ? t.mobile.makingKmzh : t.mobile.makeKmzh) : busy ? t.mobile.makingDeck : t.mobile.makeDeck}
          </Button>
          <div role="status" className="flex flex-col gap-3 empty:hidden">
            {busy && !done && <p className="text-subhead text-label-2">{t.mobile.wait}</p>}
            {done && <DoneCard done={done} />}
          </div>
          {error && (
            <p role="alert" className="rounded-2xl bg-red/10 p-4 text-subhead text-red">
              {error}
            </p>
          )}
          <Link href="/?all=1" className="flex min-h-11 items-center justify-center text-subhead font-bold text-accent">
            {t.mobile.more}
          </Link>
        </form>
      )}
    </>
  );
}

const inputClass =
  "block min-h-12 w-full rounded-xl border border-accent/25 bg-surface px-3.5 text-body outline-none placeholder:text-label-3 focus:border-accent focus:ring-4 focus:ring-accent/20";

function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-subhead font-bold">
        {title} {hint && <span className="font-normal text-label-2">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/** Подпись над переключателем: не label, иначе нажатие на подпись выбирало бы первую кнопку */
function Choice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-subhead font-bold">{title}</span>
      {children}
    </div>
  );
}

function DoneCard({ done }: { done: Done }) {
  const t = useT();
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/12 text-accent">
          <LucideIcon svg={Check} className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-callout font-bold">{t.mobile.done}</p>
          <p className="truncate text-subhead text-label-2">{done.topic}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <DownloadButton run={done.download} wide />
        <Link href={done.href} className="flex min-h-11 items-center justify-center rounded-xl bg-fill text-subhead font-bold">
          {t.common.open}
        </Link>
      </div>
    </div>
  );
}

function DownloadButton({ run, wide = false }: { run: () => Promise<void>; wide?: boolean }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const click = async () => {
    setState("busy");
    try {
      await run();
      setState("idle");
    } catch {
      setState("error");
    }
  };
  const label = state === "error" ? t.mobile.downloadError : t.mobile.download;
  return (
    <button
      type="button"
      onClick={click}
      disabled={state === "busy"}
      aria-label={label}
      title={label}
      className={`flex shrink-0 items-center justify-center gap-2 rounded-xl text-subhead font-bold disabled:opacity-50 ${
        wide ? "min-h-11 bg-accent/12" : "size-11"
      } ${state === "error" ? "text-red" : "text-accent"}`}
    >
      <LucideIcon svg={Download} className={`size-5 ${state === "busy" ? "animate-pulse" : ""}`} />
      {wide && t.mobile.download}
    </button>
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

const dateOf = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`;
};

// Последние документы и презентации — тот же список, что в расширении
function HistoryTab() {
  const t = useT();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const netError = t.common.netError;

  useEffect(() => {
    let active = true;
    (async () => {
      const response = await fetch("/api/ext/history").catch(() => null);
      const data = await response?.json().catch(() => null);
      if (!active) return;
      if (response?.ok && data?.items) {
        setItems(data.items);
        setError(null);
      } else setError(data?.error ?? netError);
    })();
    return () => {
      active = false;
    };
  }, [netError]);

  if (error) return <p role="alert" className="mt-4 rounded-2xl bg-red/10 p-4 text-subhead text-red">{error}</p>;
  if (!items)
    return (
      <div className="mt-4 flex flex-col gap-2" aria-busy="true">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="h-16 animate-pulse rounded-xl bg-fill" />
        ))}
      </div>
    );
  if (items.length === 0) return <p className="mt-10 text-center text-subhead text-label-2">{t.mobile.empty}</p>;

  return (
    <>
      <ul className="mt-4 divide-y divide-separator overflow-hidden rounded-2xl bg-surface shadow-card">
        {items.map((item) => (
          <HistoryRow key={`${item.type}-${item.id}`} item={item} />
        ))}
      </ul>
      <Link href="/history" className="mt-3 flex min-h-11 items-center justify-center text-subhead font-bold text-accent">
        {t.mobile.fullHistory}
      </Link>
    </>
  );
}

function HistoryRow({ item }: { item: HistoryItem }) {
  const t = useT();
  const isLesson = item.type === "lesson";
  const name = isLesson ? t.deckTypes[item.kind as DeckType]?.name : t.docs.kinds[item.kind as DocKind]?.name;
  const icon = isLesson ? deckTypeIcon[item.kind as DeckType] : docIcon[item.kind as DocKind];
  const href = isLesson ? `/lesson/${item.id}?tab=slides` : `/subject/${item.subject}/doc-${item.kind}?doc=${item.id}`;
  // Одним нажатием скачиваются ҚМЖ и презентации; остальные документы — на своей странице
  const download = isLesson ? () => downloadLesson(item.id) : item.kind === "kmzh" ? () => downloadSavedKmzh(item.id) : null;

  return (
    <li className="flex items-center gap-1 pr-1.5">
      <Link href={href} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3 active:bg-fill">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent">
          {icon && <LucideIcon svg={icon} className="size-5" />}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-callout font-bold">{item.topic}</span>
          <span className="block truncate text-footnote text-label-2">
            {name} · {t.common.grade(item.grade)} · {dateOf(item.at)}
          </span>
        </span>
      </Link>
      {download ? (
        <DownloadButton run={download} />
      ) : (
        <Link href={href} aria-label={t.common.open} className="flex size-11 shrink-0 items-center justify-center text-accent">
          <LucideIcon svg={ExternalLink} className="size-5" />
        </Link>
      )}
    </li>
  );
}
