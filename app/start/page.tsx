import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { StartForm } from "./start-form";

// 집이 없는 사람이 동의하고 집을 만드는 곳 (S2). 이미 집이 있으면 첫 화면으로 보낸다.
export default function StartPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">시작하기</h1>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <StartContent />
      </Suspense>
    </main>
  );
}

async function StartContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (member) redirect("/");

  return <StartForm />;
}
