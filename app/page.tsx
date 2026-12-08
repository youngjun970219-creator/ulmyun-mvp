import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { LogoutButton } from "./logout-button";

// 첫 화면. 지금은 집이 있는지만 확인한다. 아이 섹션은 S3·S14에서 채운다.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p>불러오는 중…</p>}>
        <HomeContent />
      </Suspense>
      <LogoutButton />
    </main>
  );
}

async function HomeContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  return (
    <>
      <p className="text-sm">{member.display_name}의 집</p>
      <section className="flex flex-col gap-3 rounded border p-4">
        <p className="text-lg">아직 아이가 없어요</p>
        {/* 아이 추가 화면은 S3에서 만든다. 지금은 모양만 둔다 */}
        <button
          type="button"
          disabled
          className="rounded bg-black px-4 py-3 text-lg text-white opacity-40 dark:bg-white dark:text-black"
        >
          아이 추가
        </button>
        <p className="text-xs">아이 추가는 다음 단계(S3)에서 만들어요.</p>
      </section>
    </>
  );
}
