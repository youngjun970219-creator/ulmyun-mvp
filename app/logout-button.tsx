import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function logout() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// 화면 맨 아래에 두는 로그아웃 버튼
export function LogoutButton() {
  return (
    <form action={logout} className="mt-auto pt-10">
      <button type="submit" className="text-sm underline">
        로그아웃
      </button>
    </form>
  );
}
