"use server";

import { refresh, revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { afterFeedSaved } from "@/lib/feed-after-save";
import { findDuplicate } from "@/lib/find-duplicate";
import { notifyText } from "@/lib/push-notice";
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

// 홈 "오늘 패턴" 요약 칸을 눌렀을 때 (S31a, 이벤트 pattern_opened)
export async function logPatternOpened(kind: "sleep" | "feed" | "diaper") {
  if (!["sleep", "feed", "diaper"].includes(kind)) return;
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", { event_name: "pattern_opened", event_props: { kind } });
}

export type FedState =
  | { status: "idle" }
  // notice (S73): 누구에게 알림을 보냈는지
  | { status: "ok"; name: string; notice: string | null; at: number }
  // 방금 다른 사람이 남긴 이유식이 있다 (S71): 저장하지 않고 묻는다
  | { status: "duplicate"; message: string; recordId: string; at: number }
  | { status: "error"; message: string; at: number };

// 홈 준비된 이유식 [먹였어요] (S43, Q34): 지금 시각 · 그 이유식으로 S15의 record_feed()를 부른다.
// 기록 + 남은 양 −1 + 알림이 한 번에. 되돌리기는 S44
export async function feedFromCard(_prev: FedState, formData: FormData): Promise<FedState> {
  const { user, member } = await getCurrentMember();
  const at = Date.now();
  if (!user || !member) return { status: "error", message: "다시 로그인해 주세요.", at };

  const childId = String(formData.get("child_id") ?? "");
  const foodId = String(formData.get("food_id") ?? "");
  if (!childId || !foodId) return { status: "error", message: "저장하지 못했어요. 잠시 후 다시 눌러 주세요.", at };

  const supabase = await createClient();

  // 두 사람이 잇따라 눌러 두 번 남는 것을 막는다 (S71). 규칙은 시트와 같은 앞뒤 2분(S42)이고, 다른 사람이 남긴 것만 묻는다
  const confirmed = formData.get("confirm_duplicate") === "1";
  const duplicate = await findDuplicate(childId, "puree", new Date(), user.id, { othersOnly: true });
  if (duplicate && !confirmed) {
    // 상대가 남긴 기록과 줄어든 개수를 뒤 화면에도 보여 준다
    refresh();
    return { status: "duplicate", message: duplicate.message, recordId: duplicate.recordId, at };
  }
  if (duplicate && confirmed) {
    await supabase.rpc("log_event", {
      event_name: "duplicate_prompted",
      event_props: { kind: "puree", answer: "save_separately", existing_record_id: duplicate.recordId, from: "home_food_card" },
    });
  }

  const { data, error } = await supabase.rpc("record_feed", {
    p_child_id: childId,
    p_kind: "puree",
    p_prepared_food_id: foodId,
  });
  const saved = Array.isArray(data) ? data[0] : null;
  if (error?.message?.includes("food_empty")) {
    refresh();
    return { status: "error", message: "남은 개수가 없어요. 목록을 다시 확인해 주세요.", at };
  }
  if (error || !saved) return { status: "error", message: "저장하지 못했어요. 잠시 후 다시 눌러 주세요.", at };

  const savedAt = Date.now();
  const notified = await afterFeedSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    kind: "puree",
    recordId: saved.record_id,
    menu: saved.menu,
    withFood: true,
    fedAt: new Date(savedAt),
    savedAt,
    from: "home_food_card",
  });

  refresh();
  return { status: "ok", name: saved.menu ?? "이유식", notice: notifyText(notified), at: savedAt };
}

// 홈 [먹였어요] 겹침 안내에서 [그만두기]를 골랐을 때 (S71). 아무것도 저장하지 않는다
export async function dropDuplicateFeed(existingRecordId: string) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return;
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "duplicate_prompted",
    event_props: { kind: "puree", answer: "cancel", existing_record_id: existingRecordId, from: "home_food_card" },
  });
}
