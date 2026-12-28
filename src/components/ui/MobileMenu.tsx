"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-static";
import { useT } from "@/i18n/client";
import { InstallButton } from "@/components/ui/InstallButton";
import { LucideIcon } from "@/components/ui/LucideIcon";
import type { NavItem } from "@/components/ui/NavLinks";
import { LanguageSwitch, TextSizeControl, ThemeToggle } from "@/components/ui/PreferenceControls";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "?";

// Меню на телефоне, как в расширении: кружок с инициалами, под ним — разделы сайта,
// размер текста, язык, тема и выход.
export function MobileMenu({ name, items }: { name: string; items: NavItem[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Нажатие мимо меню или Esc закрывает его
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative md:hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`${t.mobile.menu}: ${name}`}
        className="flex size-11 items-center justify-center rounded-full bg-accent/12 text-subhead font-extrabold text-accent"
      >
        {initials(name)}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+0.5rem)] max-h-[calc(100dvh-5rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-separator bg-surface p-2 shadow-lg">
          <div className="flex min-h-11 items-center justify-between gap-2 border-b border-separator px-3 pb-2">
            <p className="truncate text-subhead font-bold">{name}</p>
            <InstallButton />
          </div>
          <nav className="mt-1 flex flex-col">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-callout font-semibold active:bg-fill"
              >
                <LucideIcon svg={item.icon} className="size-5 text-accent" />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-1 flex items-center gap-2 border-t border-separator px-1 py-2">
            <TextSizeControl up grow />
            <LanguageSwitch up grow alignRight />
            <ThemeToggle large />
          </div>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-callout font-semibold text-red active:bg-red/10">
              <LucideIcon svg={LogOut} className="size-5" />
              {t.nav.logout}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
