"use client";

import { PopoverSelect } from "@/components/ui/Popover";
import { useT } from "@/i18n/client";

// Иллюстрации-украшения на слайдах (титул, сбоку от текста, к примерам, фон —
// slides/decor.ts): включены по умолчанию, учитель может выключить.

export function DecorPicker({ value, onChange }: { value?: boolean; onChange: (decor: boolean | undefined) => void }) {
  const t = useT();
  const current = value === false ? "off" : "on";
  const name = (v: string) => (v === "off" ? t.lesson.decorOff : t.lesson.decorOn);
  return (
    <PopoverSelect
      value={current}
      onChange={(v) => onChange(v === "off" ? false : undefined)}
      ariaLabel={t.lesson.decor}
      full
      trigger={
        <span>
          {t.lesson.decor}: {name(current)}
        </span>
      }
      options={["on", "off"].map((v) => ({ value: v, ariaLabel: name(v), label: <span className="text-body">{name(v)}</span> }))}
    />
  );
}
