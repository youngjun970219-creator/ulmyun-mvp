import "server-only";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

// 지금 로그인한 사람과, 그 사람이 속한 집(구성원 줄). 집이 없으면 member가 null.
// 행 단위 보안 때문에 같은 집 사람의 줄만 읽히므로, 내 줄은 user_id로 골라 온다.
export async function getCurrentMember() {
  const user = await getCurrentUser();
  if (!user) return { user: null, member: null };

  const supabase = await createClient();
  const { data } = await supabase
    .from("members")
    .select("household_id, display_name, health_consent")
    .eq("user_id", user.id)
    .maybeSingle();

  return { user, member: data };
}
