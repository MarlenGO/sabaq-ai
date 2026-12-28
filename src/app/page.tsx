import { Suspense } from "react";
import { RecentLessons } from "@/components/RecentLessons";
import { HomeSwitch, MobileHome } from "@/components/home/MobileHome";
import { SubjectGrid } from "@/components/home/SubjectGrid";
import { currentUser } from "@/lib/auth";

// Главная. На компьютере и планшете: предметы карточками, ниже — свои уроки и библиотека,
// создание начинается со страницы предмета (/subject/[предмет]).
// На телефоне: вкладки ҚМЖ / Презентация / Тарих, как в расширении.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-[96rem] flex-1 px-4 pb-24 pt-4 sm:px-8 md:pt-8">
      <Suspense>
        <HomeSwitch phone={<Phone />}>
          <SubjectGrid />
          <Suspense>
            <RecentLessons />
          </Suspense>
        </HomeSwitch>
      </Suspense>
    </main>
  );
}

async function Phone() {
  const user = await currentUser();
  return user && <MobileHome teacher={user.name} />;
}
