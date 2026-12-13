"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { callingName, withObject, withSubject } from "@/lib/names";
import { notifyHousehold } from "@/lib/push";
import { SELECTED_CHILD_COOKIE, SELECTED_CHILD_MAX_AGE } from "@/lib/selected-child";
import { FEED_MEMO_MAX, FEED_MENU_MAX, type FeedKind } from "./feed";

export type FeedFormState = { status: "idle" } | { status: "error"; message: string };

const FUTURE = "아직 오지 않은 시각이에요. 먹인 시각을 한 번 더 확인해 주세요.";
const EMPTY = "남은 개수가 없어요. 목록을 다시 확인해 주세요.";
const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";
const KINDS: FeedKind[] = ["puree", "meal", "snack"];
const KIND_WORD: Record<FeedKind, string> = { puree: "이유식", meal: "밥", snack: "간식" };

// 한국 시간 "14:20"
function koreaTime(date: Date) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

// 이유식·밥·간식 기록 (S15). 기록 저장과 준비된 이유식 1개 줄이기는 DB 함수 record_feed()가 한 번에 한다.
// 저장하면 남긴 사람을 뺀 구성원에게 사실만 알린다 (Q10, 지킬 것 3)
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
  const at = String(formData.get("at") ?? "");
  const from = formData.get("from") === "home" ? "home" : "tab";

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

  // 시각을 바꾸지 않았으면 비워 보내고 DB가 지금 시각을 쓴다. 바꿨으면 한국 시간으로 읽는다
  let startedAt: Date | null = null;
  if (at) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) {
      return { status: "error", message: "먹인 시각을 다시 골라 주세요." };
    }
    startedAt = new Date(`${at}:00+09:00`);
    if (Number.isNaN(startedAt.getTime())) {
      return { status: "error", message: "먹인 시각을 다시 골라 주세요." };
    }
    if (startedAt.getTime() > Date.now() + 60_000) return { status: "error", message: FUTURE };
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
  const fedAt = startedAt ?? new Date(savedAt);

  // 테스트 숫자 (Q13): 종류, 어디서 들어왔나(홈 수유 버튼 / 가운데 +), 먹인 시각과 저장 시각의 차이(분)
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: saved.record_id,
      kind,
      from,
      with_food: Boolean(foodId),
      delay_min: Math.max(0, Math.round((savedAt - fedAt.getTime()) / 60_000)),
    },
  });

  // 사실만 알린다: "아빠가 14:20에 하윤이에게 소고기죽을 먹였어요" (아이가 둘 이상이면 아이 이름)
  try {
    const { data: kids } = await supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null);
    const child = kids?.find((k) => k.id === childId);
    const toChild = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)}에게 ` : "";
    const what = saved.menu ?? KIND_WORD[kind];
    await notifyHousehold(member.household_id, user.id, {
      body: `${withSubject(member.display_name)} ${koreaTime(fedAt)}에 ${toChild}${withObject(what)} 먹였어요`,
      url: "/",
      tag: `record-${saved.record_id}`,
    });
  } catch (e) {
    console.error("[push] 먹이기 기록 알림 실패", e);
  }

  // 홈에서 방금 남긴 아이가 보이게 한다
  (await cookies()).set(SELECTED_CHILD_COOKIE, childId, {
    path: "/",
    maxAge: SELECTED_CHILD_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
  });
  redirect("/");
}
