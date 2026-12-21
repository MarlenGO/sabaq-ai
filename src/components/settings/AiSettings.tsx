"use client";

import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { ClaudeModel } from "@/lib/storage/ai-settings";

type Provider = "gemini" | "claude";
interface View {
  provider: Provider;
  model: ClaudeModel;
  /** Последние 4 знака сохранённого ключа Claude; null — ключа нет */
  keyEnd: string | null;
}

const models: { id: ClaudeModel; name: string; hint: "sonnetHint" | "haikuHint" }[] = [
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", hint: "sonnetHint" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", hint: "haikuHint" },
];

// Переключатель AI. Gemini — ключ сайта, вводить ничего не нужно.
// Claude — свой ключ учителя: проверяется при сохранении и хранится, пока не вернулись на Gemini.
export function AiSettings({ initial }: { initial: View }) {
  const t = useT();
  const [saved, setSaved] = useState(initial);
  const [provider, setProvider] = useState<Provider>(initial.provider);
  const [model, setModel] = useState<ClaudeModel>(initial.model);
  const [key, setKey] = useState("");
  const [editingKey, setEditingKey] = useState(initial.keyEnd === null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const send = (body: object, after: () => void) =>
    startTransition(async () => {
      setMessage(null);
      const response = await fetch("/api/settings/ai", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).catch(() => null);
      const data = await response?.json().catch(() => null);
      if (!response?.ok) {
        setMessage({ ok: false, text: data?.error ?? t.common.netError });
        return;
      }
      after();
      setMessage({ ok: true, text: t.settings.saved });
    });

  const choose = (next: Provider) => {
    setMessage(null);
    if (next === "gemini" && saved.provider === "claude") {
      // Возврат на Gemini удаляет ключ — спрашиваем
      if (!confirm(t.settings.toGemini)) return;
      send({ provider: "gemini" }, () => {
        setSaved({ provider: "gemini", model, keyEnd: null });
        setProvider("gemini");
        setEditingKey(true);
        setKey("");
      });
      return;
    }
    setProvider(next);
  };

  const save = () => {
    const newKey = editingKey ? key.trim() : "";
    send({ provider: "claude", model, ...(newKey ? { key: newKey } : {}) }, () => {
      setSaved({ provider: "claude", model, keyEnd: newKey ? newKey.slice(-4) : saved.keyEnd });
      setEditingKey(false);
      setKey("");
    });
  };

  return (
    <section className="rounded-2xl bg-surface p-5 shadow-card">
      <h2 className="text-title3 font-bold">{t.settings.ai}</h2>
      <div className="mt-3">
        <SegmentedControl
          size="lg"
          ariaLabel={t.settings.ai}
          value={provider}
          onChange={choose}
          options={[
            { value: "gemini", label: "Gemini" },
            { value: "claude", label: "Claude" },
          ]}
        />
      </div>

      {provider === "claude" && (
        <form
          className="mt-5 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pending) save();
          }}
        >
          <div>
            <label htmlFor="claude-key" className="text-subhead font-semibold">
              {t.settings.claudeKey}
            </label>
            {editingKey ? (
              <input
                id="claude-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="sk-ant-…"
                className="mt-1.5 h-12 w-full rounded-xl border border-separator bg-surface px-4 font-mono text-body outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/20"
              />
            ) : (
              <div className="mt-1.5 flex h-12 items-center justify-between gap-3 rounded-xl bg-fill px-4">
                <span className="font-mono text-body">{t.settings.keySaved(saved.keyEnd ?? "")}</span>
                <Button type="button" variant="plain" onClick={() => setEditingKey(true)}>
                  {t.settings.changeKey}
                </Button>
              </div>
            )}
            <p className="mt-1.5 text-footnote text-label-2">{t.settings.keySafe}</p>
          </div>

          <fieldset>
            <legend className="text-subhead font-semibold">{t.settings.model}</legend>
            <div className="mt-1.5 divide-y divide-separator overflow-hidden rounded-xl border border-separator">
              {models.map((m) => (
                <label key={m.id} className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-fill">
                  <input
                    type="radio"
                    name="claude-model"
                    checked={model === m.id}
                    onChange={() => setModel(m.id)}
                    className="size-5 accent-accent"
                  />
                  <span>
                    <span className="block text-body font-semibold">{m.name}</span>
                    <span className="block text-footnote text-label-2">{t.settings[m.hint]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending || (editingKey && !key.trim())}>
              {pending ? t.settings.checking : t.settings.save}
            </Button>
          </div>
        </form>
      )}

      {message && (
        <p role="status" className={`mt-3 text-subhead ${message.ok ? "text-accent" : "text-red"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
