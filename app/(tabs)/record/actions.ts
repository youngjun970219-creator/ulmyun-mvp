"use server";

import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { withObject, withSubject } from "@/lib/names";
import {
  afterActivitySaved,
  afterDiaperSaved,
  afterFeedSaved,
  afterFinishedFeedSaved,
  afterGrowthSaved,
  afterMedicineSaved,
  afterNoteSaved,
  afterSideSwitched,
  afterSleepEnded,
  afterSleepStarted,
  afterTemperatureSaved,
  afterTimerEnded,
  afterTimerStarted,
} from "@/lib/feed-after-save";
import { SELECTED_CHILD_COOKIE, SELECTED_CHILD_MAX_AGE } from "@/lib/selected-child";
import { koreaDayOfIso, koreaLocalMinute } from "@/lib/record-text";
import {
  ACTIVITY_MINUTES_MAX,
  ACTIVITY_TYPE_LABEL,
  NOTE_MAX,
  type ActivityType,
  FEED_MEMO_MAX,
  FEED_MENU_MAX,
  FUTURE_MESSAGE,
  GROWTH_FIELDS,
  GROWTH_RANGE,
  type GrowthField,
  TEMP_MAX,
  TEMP_MIN,
  TIME_CHIPS,
  TIMER_RUNNING_MESSAGE,
  FORMULA_ML_MAX,
  FORMULA_ML_MIN,
  DURATION_STEPS,
  DIAPER_COLOR_LABEL,
  DIAPER_TEXTURE_LABEL,
  DIAPER_TYPE_LABEL,
  MEDICINE_AMOUNT_MAX,
  MEDICINE_NAME_MAX,
  MEDICINE_UNIT_LABEL,
  MEDICINE_UNIT_OBJECT,
  medicineLabel,
  type MedicineUnit,
  type DiaperColor,
  type DiaperTexture,
  type DiaperType,
  type FeedKind,
  type FeedMode,
  type SideChoice,
  type Side,
  type TimeChip,
} from "./feed";

export type FeedFormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  // 같은 기록 알림 (S42): 저장하지 않고 그 기록을 알려 준다
  | { status: "duplicate"; message: string; recordId: string; kind: FeedKind };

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
  // 수유 "지금은" (S41b): 먹는 중 / 다 먹었어요. 모유 양쪽은 다 먹었어요에서만
  const timerKind = kind === "breast" || kind === "formula";
  const mode: FeedMode = formData.get("mode") === "finished" ? "finished" : "ongoing";
  const sideChoice = String(formData.get("side") ?? "") as SideChoice;
  const side = sideChoice as Side;
  if (kind === "breast" && !(SIDES.includes(side) || (mode === "finished" && sideChoice === "both"))) {
    return { status: "error", message: "왼쪽·오른쪽을 골라 주세요." };
  }
  const duration = Number(formData.get("duration") ?? 0);
  if (timerKind && mode === "finished" && !DURATION_STEPS.includes(duration)) {
    return { status: "error", message: "먹은 시간을 골라 주세요." };
  }
  // 분유 [다 먹었어요]의 ml: 비우면 "양 안 적음" (S41b)
  const mlText = String(formData.get("ml") ?? "").trim();
  let ml: number | null = null;
  if (kind === "formula" && mode === "finished" && mlText) {
    ml = Number(mlText);
    if (!Number.isInteger(ml) || ml < FORMULA_ML_MIN || ml > FORMULA_ML_MAX) {
      return { status: "error", message: `먹인 양을 ${FORMULA_ML_MIN}~${FORMULA_ML_MAX}ml 사이 숫자로 적거나 비워 주세요.` };
    }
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

  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };
  let startedAt = time.date;
  // [다 먹었어요]: 고른 시각은 다 먹은 시각, 시작은 그보다 먹은 시간만큼 앞
  const finished = timerKind && mode === "finished";
  const endedAt = finished ? (time.date ?? new Date()) : null;
  if (endedAt) startedAt = new Date(endedAt.getTime() - duration * 60_000);

  const supabase = await createClient();

  // 같은 기록 알림 (S42): 같은 아이 · 같은 종류 · 시각 앞뒤 2분 · 숨기지 않은 기록이 있으면 저장하지 않고 묻는다.
  // 같은 사람이 남긴 것도 묻는다 [slices 제안]. [따로 저장]은 confirm_duplicate=1로 다시 보낸다
  const confirmed = formData.get("confirm_duplicate") === "1";
  const duplicate = await findDuplicate(childId, kind, startedAt ?? new Date(), user.id);
  if (duplicate && !confirmed) return duplicate;
  if (duplicate && confirmed) {
    await supabase.rpc("log_event", {
      event_name: "duplicate_prompted",
      event_props: { kind, answer: "save_separately", existing_record_id: duplicate.recordId },
    });
  }

  // [다 먹었어요] (S41b): 시작 · 끝을 한 번에. 알림도 한 번
  if (finished && startedAt && endedAt) {
    const { data, error } = await supabase.rpc("record_finished_feed", {
      p_child_id: childId,
      p_kind: kind,
      p_side: kind === "breast" ? sideChoice : null,
      p_started_at: startedAt.toISOString(),
      p_ended_at: endedAt.toISOString(),
      p_ml: ml,
      p_memo: memo || null,
    });
    if (error?.code === "22008") return { status: "error", message: FUTURE };
    const saved = Array.isArray(data) ? data[0] : null;
    if (error || !saved) return { status: "error", message: SAVE_FAILED };
    await afterFinishedFeedSaved({
      householdId: member.household_id,
      userId: user.id,
      displayName: member.display_name,
      childId,
      kind: kind as "breast" | "formula",
      side: kind === "breast" ? sideChoice : null,
      ml,
      recordId: saved.record_id,
      startedAt,
      endedAt,
      savedAt: Date.now(),
      timeChip: chip,
    });
    return goHome(childId);
  }

  // 모유(S16) · 분유(S17) [먹는 중]: 시작만 남긴다. 끝은 진행 중 표시의 [끝]에서.
  // 자는 중이면 DB가 잠을 수유 시작 시각에 끝낸다(S22, 12/13 사용자 결정). 알림은 수유 시작 하나만 [가정]
  if (kind === "breast" || kind === "formula") {
    const { data: sleeping } = await supabase
      .from("records")
      .select("id")
      .eq("child_id", childId)
      .eq("kind", "sleep")
      .is("ended_at", null)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();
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
    if (sleeping) {
      await supabase.rpc("log_event", {
        event_name: "timer_ended",
        event_props: { record_id: sleeping.id, kind: "sleep", by: "feed_start", feed_record_id: started.record_id },
      });
    }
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

// 시각 (S41a): 빠른 칩이면 저장하는 순간에서 N분 전, 휠이면 고른 한국 시각. "지금"은 null(DB가 지금 시각을 쓴다)
function readTime(
  chip: TimeChip,
  at: string,
): { ok: true; date: Date | null } | { ok: false; message: string } {
  if (chip === "wheel") {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { ok: false, message: BAD_TIME };
    const date = new Date(`${at}:00+09:00`);
    if (Number.isNaN(date.getTime())) return { ok: false, message: BAD_TIME };
    if (date.getTime() > Date.now() + 60_000) return { ok: false, message: FUTURE };
    return { ok: true, date };
  }
  const quick = TIME_CHIPS.find((c) => c.key === chip);
  if (!quick) return { ok: false, message: BAD_TIME };
  return { ok: true, date: quick.minutes > 0 ? new Date(Date.now() - quick.minutes * 60_000) : null };
}

const DUP_KIND_WORD: Record<FeedKind, string> = {
  puree: "이유식",
  meal: "밥",
  snack: "간식",
  breast: "모유 수유",
  formula: "분유",
};

// "1분 전에 엄마가 분유 140ml를 남겼어요" (S42, 11 4-1). 사실만 쓴다
async function findDuplicate(
  childId: string,
  kind: FeedKind,
  at: Date,
  userId: string,
): Promise<Extract<FeedFormState, { status: "duplicate" }> | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("records")
    .select("id, household_id, started_at, menu, detail, created_by")
    .eq("child_id", childId)
    .eq("kind", kind)
    .is("deleted_at", null)
    .gte("started_at", new Date(at.getTime() - 120_000).toISOString())
    .lte("started_at", new Date(at.getTime() + 120_000).toISOString())
    .order("started_at", { ascending: false })
    .limit(1)
    .returns<
      {
        id: string;
        household_id: string;
        started_at: string;
        menu: string | null;
        detail: Record<string, unknown> | null;
        created_by: string;
      }[]
    >();
  const found = data?.[0];
  if (!found) return null;

  const { data: who } = await supabase
    .from("members")
    .select("display_name")
    .eq("household_id", found.household_id)
    .eq("user_id", found.created_by)
    .maybeSingle();
  const minutes = Math.floor((Date.now() - new Date(found.started_at).getTime()) / 60_000);
  const ago = minutes < 1 ? "방금" : `${minutes}분 전에`;
  const subject =
    found.created_by === userId ? "내가" : withSubject(who?.display_name ?? "다른 사람");
  const ml = typeof found.detail?.ml === "number" ? found.detail.ml : null;
  const what =
    kind === "formula" && ml ? `분유 ${ml}ml를` : withObject(found.menu ?? DUP_KIND_WORD[kind]);
  return {
    status: "duplicate",
    message: `${ago} ${subject} ${what} 남겼어요`,
    recordId: found.id,
    kind,
  };
}

// [그 기록 고치기]를 골랐을 때 (S42). 새 기록은 남기지 않고, 화면이 그 기록의 고치기 시트로 바뀐다
export async function chooseDuplicateEdit(existingRecordId: string, kind: FeedKind) {
  const { user } = await getCurrentMember();
  if (!user) redirect("/login");
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "duplicate_prompted",
    event_props: { kind, answer: "edit_existing", existing_record_id: existingRecordId },
  });
}

// ── 먹이기 기록 고치기 (S42, Q48 · Q11): 누구나 언제든. 진행 중인 수유는 시작한 사람만 (DB가 막는다) ──

export async function editFeed(
  _prev: TimerActionState,
  formData: FormData,
): Promise<TimerActionState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  const start = readTime(
    String(formData.get("time_chip") ?? "now") as TimeChip,
    String(formData.get("at") ?? ""),
  );
  if (!start.ok) return { status: "error", message: start.message };
  // 시각을 건드리지 않았으면 원래 시각(초까지)을 그대로 둔다. 휠은 분까지만 고르기 때문
  const startedAt = readIso(formData.get("keep_start")) ?? start.date ?? new Date();
  let endedAt: Date | null = null;
  if (formData.get("has_end") === "1") {
    const end = readTime(
      String(formData.get("end_chip") ?? "now") as TimeChip,
      String(formData.get("end_at") ?? ""),
    );
    if (!end.ok) return { status: "error", message: end.message };
    endedAt = readIso(formData.get("keep_end")) ?? end.date ?? new Date();
  }
  const menu = formData.has("menu") ? String(formData.get("menu") ?? "").trim() : null;
  const memo = String(formData.get("memo") ?? "").trim();
  if (menu && menu.length > FEED_MENU_MAX) {
    return { status: "error", message: `메뉴는 ${FEED_MENU_MAX}자까지 적을 수 있어요.` };
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  let ml: number | null = null;
  if (formData.has("ml")) {
    ml = Number(String(formData.get("ml")).trim());
    if (!Number.isInteger(ml) || ml < FORMULA_ML_MIN || ml > FORMULA_ML_MAX) {
      return { status: "error", message: `먹인 양을 ${FORMULA_ML_MIN}~${FORMULA_ML_MAX}ml 사이 숫자로 적어 주세요.` };
    }
  }

  // S26: 준비된 이유식에서 고른 기록은 다른 준비된 이유식으로 바꿀 수 있다(개수는 DB가 옮긴다)
  const foodId = String(formData.get("prepared_food_id") ?? "") || null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("edit_feed", {
    p_record_id: recordId,
    p_started_at: startedAt.toISOString(),
    p_ended_at: endedAt?.toISOString() ?? null,
    p_menu: menu,
    p_ml: ml,
    p_memo: memo || null,
    p_prepared_food_id: foodId,
  });
  if (error?.code === "P0001") return { status: "error", message: EMPTY };
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  if (error?.code === "23514") {
    return { status: "error", message: "끝난 시각은 시작한 시각보다 앞설 수 없어요." };
  }
  if (error?.code === "42501") {
    return { status: "error", message: "진행 중인 수유는 시작한 사람만 고칠 수 있어요." };
  }
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };
  await supabase.rpc("log_event", {
    event_name: "record_edited",
    event_props: { record_id: recordId, from: "sheet", food_changed: Boolean(foodId) },
  });
  // S26: 오늘 기록 목록에서 열었으면 그 날 목록으로 돌아간다
  if (formData.get("back") === "today") redirect(todayPath(saved.child_id, startedAt.toISOString()));
  return goHome(saved.child_id);
}

function readIso(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// 홈에서 방금 남긴 아이가 보이게 하고, 시트 주소(/record)를 홈으로 바꿔 둔다. 뒤로 가기로 시트가 다시 열리지 않게
// ── 기저귀 (S20) ─────────────────────────────
// 건강 정보에 동의한 사람만 남긴다(Q14). DB 함수 record_diaper()와 정책도 막는다
export type DiaperFormState = { status: "idle" } | { status: "error"; message: string };

export async function recordDiaper(
  _prev: DiaperFormState,
  formData: FormData,
): Promise<DiaperFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  if (!member.health_consent) {
    return { status: "error", message: "건강 정보에 동의한 사람만 기저귀를 남길 수 있어요." };
  }

  const childId = String(formData.get("child_id") ?? "");
  const type = String(formData.get("type") ?? "") as DiaperType;
  const color = (String(formData.get("color") ?? "") || null) as DiaperColor | null;
  const texture = (String(formData.get("texture") ?? "") || null) as DiaperTexture | null;
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");
  // 피·점액이 보여요 (S30d): 대변 · 둘 다일 때만
  const blood = formData.get("blood") === "1";

  if (!childId || !(type in DIAPER_TYPE_LABEL)) {
    return { status: "error", message: "소변·대변·둘 다 중에서 골라 주세요." };
  }
  if ((color && !(color in DIAPER_COLOR_LABEL)) || (texture && !(texture in DIAPER_TEXTURE_LABEL))) {
    return { status: "error", message: SAVE_FAILED };
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  // 색 · 상태는 대변 · 둘 다일 때만 남긴다
  const keepDetail = type !== "pee";
  const { data, error } = await supabase.rpc("record_diaper", {
    p_child_id: childId,
    p_type: type,
    p_color: keepDetail ? color : null,
    p_texture: keepDetail ? texture : null,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
    p_blood: keepDetail && blood,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterDiaperSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    type,
    color: keepDetail ? color : null,
    texture: keepDetail ? texture : null,
    blood: keepDetail && blood,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

// ── 투약 (S23) ─────────────────────────────
// 약 버튼(지난번 양 그대로) · [고치기] · [새 약]이 모두 여기로 온다. 건강 정보에 동의한 사람만(Q14).
// 약 추천 · 용량 안내 · 다음 투약 가능 시간은 없다. 남긴 사실만 알린다
export type MedicineFormState = { status: "idle" } | { status: "error"; message: string };
const MEDICINE_VIA = ["button", "edit", "new"] as const;

export async function recordMedicine(
  _prev: MedicineFormState,
  formData: FormData,
): Promise<MedicineFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  if (!member.health_consent) {
    return { status: "error", message: "건강 정보에 동의한 사람만 투약을 남길 수 있어요." };
  }

  const childId = String(formData.get("child_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const amountText = String(formData.get("amount") ?? "").trim();
  const unit = String(formData.get("unit") ?? "") as MedicineUnit;
  const memo = String(formData.get("memo") ?? "").trim();
  const viaRaw = String(formData.get("via") ?? "new");
  const via = (MEDICINE_VIA as readonly string[]).includes(viaRaw) ? viaRaw : "new";
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");

  if (!childId) return { status: "error", message: SAVE_FAILED };
  if (!name) return { status: "error", message: "약 이름을 적어 주세요." };
  if (name.length > MEDICINE_NAME_MAX) {
    return { status: "error", message: `약 이름은 ${MEDICINE_NAME_MAX}자까지 적을 수 있어요.` };
  }
  const amount = Number(amountText);
  if (
    !amountText ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > MEDICINE_AMOUNT_MAX ||
    // 2.55 * 100 = 254.999… 같은 소수 오차는 봐준다
    Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6
  ) {
    return {
      status: "error",
      message: `양은 0보다 크고 ${MEDICINE_AMOUNT_MAX} 이하로, 소수 둘째 자리까지 적어 주세요.`,
    };
  }
  if (!(unit in MEDICINE_UNIT_LABEL)) return { status: "error", message: "단위를 골라 주세요." };
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_medicine", {
    p_child_id: childId,
    p_name: name,
    p_amount: amount,
    p_unit: unit,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterMedicineSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    name,
    amount,
    unit,
    label: medicineLabel({ name, amount, unit }),
    objectParticle: MEDICINE_UNIT_OBJECT[unit],
    via,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

// ── 활동 · 노트 (S25, Q22). 같은 집 구성원 누구나 (건강 정보 아님) ─────────

export type SimpleFormState = { status: "idle" } | { status: "error"; message: string };

export async function recordActivity(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "");
  const type = String(formData.get("type") ?? "") as ActivityType;
  const minutesText = String(formData.get("minutes") ?? "").trim();
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");

  if (!childId) return { status: "error", message: SAVE_FAILED };
  if (!(type in ACTIVITY_TYPE_LABEL)) return { status: "error", message: "활동 종류를 골라 주세요." };
  let minutes: number | null = null;
  if (minutesText) {
    minutes = Number(minutesText);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > ACTIVITY_MINUTES_MAX) {
      return {
        status: "error",
        message: `걸린 시간은 1분부터 ${ACTIVITY_MINUTES_MAX}분까지 적을 수 있어요.`,
      };
    }
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_activity", {
    p_child_id: childId,
    p_type: type,
    p_minutes: minutes,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterActivitySaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    type,
    minutes,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

export async function recordNote(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "");
  const text = String(formData.get("text") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");

  if (!childId) return { status: "error", message: SAVE_FAILED };
  if (!text) return { status: "error", message: "노트에 남길 글을 적어 주세요." };
  if (text.length > NOTE_MAX) {
    return { status: "error", message: `노트는 ${NOTE_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_note", {
    p_child_id: childId,
    p_text: text,
    p_started_at: time.date?.toISOString() ?? null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterNoteSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    length: text.length,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

// ── 체온 (S30d, Q51): °C 소수 한 자리 · 시각 · 메모. 잰 곳은 받지 않는다. 건강 정보에 동의한 사람만 ─────
// 범위는 feed.ts TEMP_MIN · TEMP_MAX. 판정 글은 쓰지 않는다

export async function recordTemperature(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  if (!member.health_consent) {
    return { status: "error", message: "건강 정보에 동의한 사람만 체온을 남길 수 있어요." };
  }

  const childId = String(formData.get("child_id") ?? "");
  const raw = String(formData.get("celsius") ?? "").trim().replace(",", ".");
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");

  if (!childId) return { status: "error", message: SAVE_FAILED };
  const celsius = Math.round(Number(raw) * 10) / 10;
  if (!raw || !Number.isFinite(celsius) || celsius < TEMP_MIN || celsius > TEMP_MAX) {
    return { status: "error", message: `체온은 ${TEMP_MIN}~${TEMP_MAX}℃ 사이로 적어 주세요.` };
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_temperature", {
    p_child_id: childId,
    p_celsius: celsius,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterTemperatureSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    celsius,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

// ── 성장 (S24): 키 · 몸무게 · 머리둘레 중 잰 것만(하나 이상) · 시각 · 메모. 건강 정보에 동의한 사람만 ─────
// 범위는 feed.ts GROWTH_RANGE. 판정 글(정상 · 작아요)은 쓰지 않는다

export async function recordGrowth(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  if (!member.health_consent) {
    return { status: "error", message: "건강 정보에 동의한 사람만 성장을 남길 수 있어요." };
  }

  const childId = String(formData.get("child_id") ?? "");
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const at = String(formData.get("at") ?? "");
  if (!childId) return { status: "error", message: SAVE_FAILED };

  const values: Partial<Record<GrowthField, number>> = {};
  for (const field of GROWTH_FIELDS) {
    const raw = String(formData.get(field) ?? "").trim().replace(",", ".");
    if (!raw) continue;
    const r = GROWTH_RANGE[field];
    const digits = r.step === 0.01 ? 100 : 10;
    const value = Math.round(Number(raw) * digits) / digits;
    if (!Number.isFinite(value) || value < r.min || value > r.max) {
      return { status: "error", message: `${r.label}는 ${r.min}~${r.max}${r.unit} 사이로 적어 주세요.` };
    }
    values[field] = value;
  }
  const measured = GROWTH_FIELDS.filter((f) => values[f] !== undefined);
  if (measured.length === 0) {
    return { status: "error", message: "키 · 몸무게 · 머리둘레 중 하나는 적어 주세요." };
  }
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }
  const time = readTime(chip, at);
  if (!time.ok) return { status: "error", message: time.message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_growth", {
    p_child_id: childId,
    p_height_cm: values.height_cm ?? null,
    p_weight_kg: values.weight_kg ?? null,
    p_head_cm: values.head_cm ?? null,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) return { status: "error", message: SAVE_FAILED };

  await afterGrowthSaved({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    measured,
    recordId: saved.record_id,
    at: new Date(saved.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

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

  const stay = formData.get("stay") === "1";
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
  // 잠 칸의 "수유를 먼저 끝낼까요?"에서 끝내면 시트에 남아 바로 [수면 시작]을 누른다 (S22)
  if (stay) {
    refresh();
    return { status: "idle" };
  }
  return goHome(ended.child_id);
}

// ── 수면 시작 · 끝 (S22) ─────────────────────────────
// 시작 · 끝 모두 같은 집 누구나. 수유 중에는 시작하지 않는다(DB도 막는다)
export async function startSleep(
  _prev: TimerActionState,
  formData: FormData,
): Promise<TimerActionState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const childId = String(formData.get("child_id") ?? "");
  const memo = String(formData.get("memo") ?? "").trim();
  const chip = String(formData.get("time_chip") ?? "now") as TimeChip;
  const time = readTime(chip, String(formData.get("at") ?? ""));
  if (!childId) return { status: "error", message: SAVE_FAILED };
  if (!time.ok) return { status: "error", message: time.message };
  if (memo.length > FEED_MEMO_MAX) {
    return { status: "error", message: `메모는 ${FEED_MEMO_MAX}자까지 적을 수 있어요.` };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_sleep", {
    p_child_id: childId,
    p_started_at: time.date?.toISOString() ?? null,
    p_memo: memo || null,
  });
  if (error?.code === "22008") return { status: "error", message: FUTURE };
  if (error?.code === "23505") return { status: "error", message: "이미 자는 중이에요." };
  if (error?.code === "23P01") return { status: "error", message: "진행 중인 수유가 있어요. 수유를 먼저 끝내 주세요." };
  const started = Array.isArray(data) ? data[0] : null;
  if (error || !started) return { status: "error", message: SAVE_FAILED };

  await afterSleepStarted({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId,
    recordId: started.record_id,
    startedAt: new Date(started.started_at),
    savedAt: Date.now(),
    timeChip: chip,
  });
  return goHome(childId);
}

export async function endSleep(
  _prev: TimerActionState,
  formData: FormData,
): Promise<TimerActionState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("end_sleep", { p_record_id: recordId });
  const ended = Array.isArray(data) ? data[0] : null;
  if (error?.code === "42501") return { status: "error", message: TIMER_GONE };
  if (error || !ended) return { status: "error", message: SAVE_FAILED };

  await afterSleepEnded({
    householdId: member.household_id,
    userId: user.id,
    displayName: member.display_name,
    childId: ended.child_id,
    recordId,
    startedAt: new Date(ended.started_at),
    endedAt: new Date(ended.ended_at),
    startedBy: ended.created_by,
  });
  return goHome(ended.child_id);
}

// ── 기록 고치기 · 지우기 (S26, Q11): 같은 집 누구나, 언제든. 알림은 보내지 않는다 ─────────────
// 먹이기는 시트 고치기 모드(editFeed), 그 밖의 종류(기저귀 · 잠 · 약 · 체온 · 성장 · 활동 · 노트)는 /records/[id]에서 여기로

// 시각 칸 값("YYYY-MM-DDTHH:mm", 한국 시간). 건드리지 않았으면 원래 시각(초까지)을 그대로 쓴다
function readEditTime(at: FormDataEntryValue | null, original: FormDataEntryValue | null) {
  const value = String(at ?? "");
  const orig = readIso(original);
  if (orig && value === koreaLocalMinute(orig.toISOString())) return { ok: true as const, date: orig };
  const t = readTime("wheel", value);
  if (!t.ok) return t;
  return { ok: true as const, date: t.date ?? new Date() };
}

function todayPath(childId: string | null, at: string) {
  const day = koreaDayOfIso(at);
  return childId ? `/today?child=${childId}&date=${day}` : `/today?date=${day}`;
}

const EDIT_FAILED: Record<string, string> = {
  "22008": FUTURE,
  "23514": "끝난 시각은 시작한 시각보다 앞설 수 없어요.",
  "22023": "적은 값을 다시 확인해 주세요.",
  "42501": "이 기록은 고칠 수 없어요. 건강 정보에 동의했는지, 지워진 기록인지 확인해 주세요.",
};

export async function editRecord(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const start = readEditTime(formData.get("started"), formData.get("orig_start"));
  if (!start.ok) return { status: "error", message: start.message };
  let endedAt: Date | null = null;
  if (formData.get("has_end") === "1") {
    const end = readEditTime(formData.get("ended"), formData.get("orig_end"));
    if (!end.ok) return { status: "error", message: end.message };
    endedAt = end.date;
  }
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const number = (name: string) => {
    const raw = text(name).replace(",", ".");
    return raw === "" ? null : Number(raw);
  };
  const memo = text("memo");
  if (memo.length > (kind === "note" ? NOTE_MAX : FEED_MEMO_MAX)) {
    return { status: "error", message: "글이 너무 길어요." };
  }

  let detail: Record<string, unknown> = {};
  if (kind === "diaper") {
    const type = text("type");
    const poo = type === "poo" || type === "both";
    detail = {
      type,
      color: poo ? text("color") || null : null,
      texture: poo ? text("texture") || null : null,
      blood: poo && formData.get("blood") === "1",
    };
  } else if (kind === "activity") {
    detail = { type: text("type"), minutes: number("minutes") };
  } else if (kind === "medicine") {
    detail = { name: text("name"), amount: number("amount"), unit: text("unit") };
  } else if (kind === "temperature") {
    const c = number("celsius");
    if (c === null || !Number.isFinite(c) || c < TEMP_MIN || c > TEMP_MAX) {
      return { status: "error", message: `체온은 ${TEMP_MIN}~${TEMP_MAX}℃ 사이로 적어 주세요.` };
    }
    detail = { celsius: Math.round(c * 10) / 10 };
  } else if (kind === "growth") {
    for (const field of GROWTH_FIELDS) {
      const v = number(field);
      if (v === null) continue;
      const r = GROWTH_RANGE[field];
      if (!Number.isFinite(v) || v < r.min || v > r.max) {
        return { status: "error", message: `${r.label}는 ${r.min}~${r.max}${r.unit} 사이로 적어 주세요.` };
      }
      detail[field] = Math.round(v * (r.step === 0.01 ? 100 : 10)) / (r.step === 0.01 ? 100 : 10);
    }
    if (Object.keys(detail).length === 0) {
      return { status: "error", message: "키 · 몸무게 · 머리둘레 중 하나는 적어 주세요." };
    }
  } else if (kind === "note" && !memo) {
    return { status: "error", message: "노트 글을 적어 주세요." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("edit_record", {
    p_record_id: recordId,
    p_started_at: start.date.toISOString(),
    p_ended_at: endedAt?.toISOString() ?? null,
    p_detail: detail,
    p_memo: memo || null,
  });
  const saved = Array.isArray(data) ? data[0] : null;
  if (error || !saved) {
    return { status: "error", message: (error?.code && EDIT_FAILED[error.code]) || SAVE_FAILED };
  }
  await supabase.rpc("log_event", {
    event_name: "record_edited",
    event_props: { record_id: recordId, kind: saved.kind, from: "record_page" },
  });
  // 홈 오늘 패턴 칩에서 왔으면 홈으로 (S31b)
  if (formData.get("back") === "home") redirect("/");
  redirect(todayPath(saved.child_id, start.date.toISOString()));
}

export async function deleteRecord(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const recordId = String(formData.get("record_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_record", { p_record_id: recordId });
  const gone = Array.isArray(data) ? data[0] : null;
  if (error || !gone) {
    return {
      status: "error",
      message:
        error?.code === "42501"
          ? "이 기록은 지울 수 없어요. 진행 중인 수유는 시작한 사람만 지울 수 있어요."
          : "지우지 못했어요. 잠시 후 다시 눌러 주세요.",
    };
  }
  await supabase.rpc("log_event", {
    event_name: "record_deleted",
    event_props: { record_id: recordId, kind: gone.kind },
  });
  if (formData.get("back") === "home") redirect("/");
  redirect(todayPath(gone.child_id, gone.started_at));
}
