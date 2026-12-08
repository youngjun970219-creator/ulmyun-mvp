import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";

// 첫 화면은 S14에서 만든다. 지금은 집이 없으므로 로그인한 사람을 /start로 보낸다(S2에서 바꿈).
export default function Home() {
  return (
    <Suspense fallback={<p className="p-6">불러오는 중…</p>}>
      <GoToStart />
    </Suspense>
  );
}

async function GoToStart() {
  const user = await getCurrentUser();
  redirect(user ? "/start" : "/login");
  return null;
}
