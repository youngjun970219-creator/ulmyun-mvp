"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { afterFeedSaved } from "@/lib/feed-after-save";
import { SELECTED_CHILD_COOKIE, SELECTED_CHILD_MAX_AGE } from "@/lib/selected-child";
import {
  FEED_MEMO_MAX,
  FEED_MENU_MAX,
  FUTURE_MESSAGE,
  TIME_CHIPS,
  type FeedKind,
  type TimeChip,
} from "./feed";

export type FeedFormState = { status: "idle" } | { status: "error"; message: string };

const FUTURE = `${FUTURE_MESSAGE}.`;
const EMPTY = "남은 개수가 없어요. 목록을 다시 확인해 주세요.";
const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";
const BAD_TIME = "먹인 시각을 다시 골라 주세요.";
const KINDS: FeedKind[] = ["puree", "meal", "snack"];

// 기록하기 시트의 먹이기 칸 (S15 칸 · S41a 시트). 기록 저장과 준비된 이유식 1개 줄이기는
// DB 함수 record_feed()가 한 번에 한다. 저장하면 남긴 사람을 뺀 구성원에게 사실만 알린다 (Q10, 지킬 것 3)
export async function recordFeed(
  _prev: FeedFormState,
  formData: FormData,
): Promise<FeedFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "");
  const kind = String(formData.get("kind") ?? "") as FeedKind;
  const foodId = String(formData.get("food_id") ?? "") || null;
  const custom = formData.get("custom") === "1";
  const menu = String(formData.get("menu") ?? "").trim();
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");

  if (!childId || !KINDS.includes(kind)) {
    return { status: "error", message: "무엇을 먹였는지 골라 주세요." };
  }
  if (foodId && kind !== "puree") return { status: "error", message: SAVE_FAILED };
  if (custom && menu.length < 1) {
    return { status: "error", message: "먹인 메뉴를 적어 주세요." };
  }
  if (menu.length > FEED_MENU_MAX) {
    return { status: "error", message: `메뉴는 ${FEED_MENU_MAX}자까지 적을 수 있어요.` };
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }

  // 시각 (S41a): 빠른 칩이면 저장하는 순간에서 N분 전, 휠이면 고른 한국 시각. "지금"은 비워 보내고 DB가 지금 시각을 쓴다
  let startedAt: Date | null = null;
  if (chip === "wheel") {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { status: "error", message: BAD_TIME };
    startedAt = new Date(`${at}:00+09:00`);
    if (Number.isNaN(startedAt.getTime())) return { status: "error", message: BAD_TIME };
    if (startedAt.getTime() > Date.now() + 60_000) return { status: "error", message: FUTURE };
  } else {
    const quick = TIME_CHIPS.find((c) => c.key === chip);
    if (!quick) return { status: "error", message: BAD_TIME };
    if (quick.minutes > 0) startedAt = new Date(Date.now() - quick.minutes * 60_000);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_feed", {
    p_child_id: childId,
    p_kind: kind,
    p_prepared_food_id: foodId,
    p_menu: menu || null,
    p_started_at: startedAt?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  if (error?.message?.includes("food_empty")) return { status: "error", message: EMPTY };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  const savedAt = Date.now();
  await afterFeedSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    kind,
    recordId: saved.record_id,
    menu: saved.menu,
    withFood: Boolean(foodId),
    fedAt: startedAt ?? new Date(savedAt),
    savedAt,
    from: "sheet",
    timeChip: chip,
  });

  // 홈에서 방금 남긴 아이가 보이게 한다
  (await cookies()).set(SELECTED_CHILD_COOKIE, childId, {
    path: "/",
    maxAge: SELECTED_CHILD_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
  });
  // 시트 주소(/record)를 홈으로 바꿔 둔다. 뒤로 가기로 시트가 다시 열리지 않게
  redirect("/", RedirectType.replace);
}
