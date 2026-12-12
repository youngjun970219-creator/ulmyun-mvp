"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import {
  SELECTED_CHILD_COOKIE,
  SELECTED_CHILD_MAX_AGE,
} from "@/lib/selected-child";

// 아이 선택 시트에서 아이를 고른다 (S35)
// 행 단위 보안 때문에 우리 집 아이만 읽힌다. 읽히지 않으면 아무것도 바꾸지 않는다
export async function selectChild(childId: string) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false };

  const supabase = await createClient();
  const { data: child } = await supabase
    .from("children")
    .select("id")
    .eq("id", childId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!child) return { ok: false };

  (await cookies()).set(SELECTED_CHILD_COOKIE, child.id, {
    path: "/",
    maxAge: SELECTED_CHILD_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
  });
  // 테스트 숫자. 실패해도 바꾸기는 그대로 둔다
  await supabase.rpc("log_event", {
    event_name: "child_switched",
    event_props: { child_id: child.id },
  });
  revalidatePath("/");
  return { ok: true };
}

// 홈을 연 횟수 (S14 테스트 숫자 home_opened). 화면이 실제로 열렸을 때 브라우저에서 한 번 부른다.
// 서버가 홈을 다시 그릴 때(아이 바꾸기 · 저장 뒤 새로 그리기)는 세지 않는다
export async function logHomeOpened(children: number, foods: number) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "home_opened",
    event_props: { children, foods },
  });
}
