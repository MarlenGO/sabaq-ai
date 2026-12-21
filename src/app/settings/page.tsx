import { Suspense } from "react";
import { connection } from "next/server";
import { getT } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { aiSettingsView } from "@/lib/storage/ai-settings";
import { AiSettings } from "@/components/settings/AiSettings";
import { ExtensionDownload } from "@/components/settings/ExtensionDownload";

// «Баптаулар»: какой AI пишет за учителя (Gemini / Claude со своим ключом) и расширение для браузера
export default async function Page() {
  const t = await getT();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-24 pt-8 sm:px-8">
      <title>{t.settings.title}</title>
      <h1 className="text-large font-bold tracking-tight">{t.settings.title}</h1>
      <div className="mt-6 flex flex-col gap-6">
        <Suspense fallback={<div className="h-28 animate-pulse rounded-2xl bg-fill" />}>
          <Ai />
        </Suspense>
        <ExtensionDownload />
      </div>
    </main>
  );
}

// Настройки читаются из базы при каждом открытии — внутри Suspense
async function Ai() {
  await connection();
  const user = await requireUser();
  return <AiSettings initial={await aiSettingsView(user.id)} />;
}
