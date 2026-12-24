"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// 로그아웃 (S38: 설정 맨 아래로 옮김)
// 누른 기기만 (S76). 범위를 안 적으면 그 계정의 모든 기기가 같이 로그아웃된다
export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
