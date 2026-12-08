import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { LogoutButton } from "../logout-button";

// S1 확인용 임시 화면. 동의하고 집 만들기(S2)가 이 화면을 채운다.
export default function StartPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">시작하기</h1>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <SignedInAs />
      </Suspense>
      <LogoutButton />
    </main>
  );
}

async function SignedInAs() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="rounded border p-4">
      <p>
        <span className="font-semibold">{user.email}</span>로 로그인했어요.
      </p>
      <p className="mt-1 text-sm">아직 집이 없어요. 집 만들기는 다음 단계(S2)에서 만들어요.</p>
    </div>
  );
}
