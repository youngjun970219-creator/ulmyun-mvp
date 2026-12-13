"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import {
  afterFeedSaved,
  afterSideSwitched,
  afterTimerEnded,
  afterTimerStarted,
} from "@/lib/feed-after-save";
import { SELECTED_CHILD_COOKIE, SELECTED_CHILD_MAX_AGE } from "@/lib/selected-child";
import {
  FEED_MEMO_MAX,
  FEED_MENU_MAX,
  FUTURE_MESSAGE,
  TIME_CHIPS,
  TIMER_RUNNING_MESSAGE,
  FORMULA_ML_MAX,
  FORMULA_ML_MIN,
  type FeedKind,
  type Side,
  type TimeChip,
} from "./feed";

export type FeedFormState = { status: "idle" } | { status: "error"; message: string };

const FUTURE = `${FUTURE_MESSAGE}.`;
const EMPTY = "남은 개수가 없어요. 목록을 다시 확인해 주세요.";
const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";
const BAD_TIME = "먹인 시각을 다시 골라 주세요.";
const KINDS: FeedKind[] = ["puree", "meal", "snack", "breast", "formula"];
const SIDES: Side[] = ["left", "right"];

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
  const side = String(formData.get("side") ?? "") as Side;
  if (kind === "breast" && !SIDES.includes(side)) {
    return { status: "error", message: "왼쪽·오른쪽을 골라 주세요." };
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

  // 모유(S16) · 분유(S17): 시작만 남긴다. 끝은 진행 중 표시의 [끝]에서
  if (kind === "breast" || kind === "formula") {
    const { data, error } = await supabase.rpc("start_timer", {
      p_child_id: childId,
      p_kind: kind,
      p_side: kind === "breast" ? side : null,
      p_started_at: startedAt?.toISOString() ?? null,
      p_memo: memo || null,
    });
    if (error?.code === "22008") return { status: "error", message: FUTURE };
    if (error?.code === "23505") return { status: "error", message: `${TIMER_RUNNING_MESSAGE}.` };
    const started = Array.isArray(data) ? data[0] : null;
    if (error || !started) return { status: "error", message: SAVE_FAILED };
    await afterTimerStarted({
      householdId: member.household_id,
      userId: user.id,
      displayName: member.display_name,
      childId,
      kind,
      side: kind === "breast" ? side : null,
      recordId: started.record_id,
      startedAt: new Date(started.started_at),
      savedAt: Date.now(),
      timeChip: chip,
    });
    return goHome(childId);
  }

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
  return goHome(childId);
}

// 홈에서 방금 남긴 아이가 보이게 하고, 시트 주소(/record)를 홈으로 바꿔 둔다. 뒤로 가기로 시트가 다시 열리지 않게
async function goHome(childId: string): Promise<never> {
  (await cookies()).set(SELECTED_CHILD_COOKIE, childId, {
    path: "/",
    maxAge: SELECTED_CHILD_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
  });
  redirect("/", RedirectType.replace);
}

// ── 진행 중인 수유: 쪽 바꾸기 · 끝 (S16). 시작한 사람만 (DB 함수와 정책이 막는다) ─────────

export type TimerActionState = { status: "idle" } | { status: "error"; message: string };
const NOT_MINE = "시작한 사람만 누를 수 있어요.";
const TIMER_GONE = "이미 끝났거나 찾을 수 없어요. 화면을 다시 확인해 주세요.";

export async function switchSide(
  _prev: TimerActionState,
  formData: FormData,
): Promise<TimerActionState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("switch_side", { p_record_id: recordId });
  const switched = Array.isArray(data) ? data[0] : null;
  if (error?.code === "42501") return { status: "error", message: `${NOT_MINE} ${TIMER_GONE}` };
  if (error || !switched) return { status: "error", message: SAVE_FAILED };

  await afterSideSwitched(recordId, switched.side as Side);
  // 시트는 그대로 두고 "지금 오른쪽"만 새로 그린다
  refresh();
  return { status: "idle" };
}

export async function endTimer(
  _prev: TimerActionState,
  formData: FormData,
): Promise<TimerActionState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  // 분유는 끝낼 때 ml를 넣는다 (S17, Q21-5). 모유는 ml 칸이 없다
  const mlText = formData.get("ml");
  let ml: number | null = null;
  if (mlText !== null) {
    ml = Number(String(mlText).trim());
    if (!Number.isInteger(ml) || ml < FORMULA_ML_MIN || ml > FORMULA_ML_MAX) {
      return { status: "error", message: `먹인 양을 ${FORMULA_ML_MIN}~${FORMULA_ML_MAX}ml 사이 숫자로 적어 주세요.` };
    }
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("end_timer", { p_record_id: recordId, p_ml: ml });
  const ended = Array.isArray(data) ? data[0] : null;
  if (error?.code === "42501") return { status: "error", message: `${NOT_MINE} ${TIMER_GONE}` };
  if (error || !ended) return { status: "error", message: SAVE_FAILED };

  await afterTimerEnded({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId: ended.child_id,
    kind: ended.kind === "formula" ? "formula" : "breast",
    recordId,
    startedAt: new Date(ended.started_at),
    endedAt: new Date(ended.ended_at),
    ml,
  });
  return goHome(ended.child_id);
}
