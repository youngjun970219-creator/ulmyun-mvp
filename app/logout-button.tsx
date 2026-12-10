import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { buttonClass } from "@/components/ui";

async function logout() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// 화면 맨 아래에 두는 로그아웃 버튼
export function LogoutButton() {
  return (
    <form action={logout} className="mt-auto flex justify-center pt-8">
      <button type="submit" className={`${buttonClass.text} text-sm`}>
        로그아웃
      </button>
    </form>
  );
}
