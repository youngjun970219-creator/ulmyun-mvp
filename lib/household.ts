import "server-only";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { mustRead } from "@/lib/must-read";

// 지금 로그인한 사람과, 그 사람이 속한 집(구성원 줄). 집이 없으면 member가 null.
// 행 단위 보안 때문에 같은 집 사람의 줄만 읽히므로, 내 줄은 user_id로 골라 온다.
export async function getCurrentMember() {
  const user = await getCurrentUser();
  if (!user) return { user: null, member: null };

  const supabase = await createClient();
  const found = await supabase
    .from("members")
    .select("household_id, display_name, health_consent")
    .eq("user_id", user.id)
    .maybeSingle();
  // 읽기 실패를 "집이 없음"으로 여기면 시작 화면으로 튕긴다 (S71)
  mustRead(found);

  return { user, member: found.data };
}

// 집 이름에 쓰는 사람: 집을 만든 사람의 표시 이름. 없으면 가장 먼저 들어온 사람 (invite_info와 같은 규칙)
// "아빠"가 열어도 "엄마의 집"으로 보인다 (S37에서 고침)
export async function getHouseholdOwnerName(householdId: string) {
  const supabase = await createClient();
  const [{ data: household }, { data: members }] = await Promise.all([
    supabase.from("households").select("created_by").eq("id", householdId).single(),
    supabase
      .from("members")
      .select("user_id, display_name")
      .eq("household_id", householdId)
      .order("joined_at"),
  ]);
  const owner = members?.find((m) => m.user_id === household?.created_by) ?? members?.[0];
  return owner?.display_name ?? null;
}
