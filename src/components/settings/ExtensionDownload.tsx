"use client";

import { useState } from "react";
import { Download } from "lucide-static";
import { useT } from "@/i18n/client";
import { buttonClass } from "@/components/ui/Button";
import { LucideIcon } from "@/components/ui/LucideIcon";

// Расширение для Chrome/Edge: ZIP собирает сервер (/api/extension) с адресом этого сайта внутри.
// Как установить — показываем только после нажатия, чтобы страница оставалась короткой.
export function ExtensionDownload() {
  const t = useT();
  const [clicked, setClicked] = useState(false);
  return (
    <section className="rounded-2xl bg-surface p-5 shadow-card">
      <h2 className="text-title3 font-bold">{t.settings.extension}</h2>
      <a href="/api/extension" download onClick={() => setClicked(true)} className={`mt-3 ${buttonClass("tinted", "lg")}`}>
        <LucideIcon svg={Download} className="size-5" />
        {t.settings.download}
      </a>
      {clicked && (
        <div className="mt-5">
          <h3 className="text-callout font-semibold">{t.settings.installTitle}</h3>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-6 text-body">
            {t.settings.installSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
