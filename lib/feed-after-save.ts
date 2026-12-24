import "server-only";
import { createClient } from "@/lib/supabase/server";
import { callingName, withAnd, withObject, withSubject } from "@/lib/names";
import { notifyHousehold } from "@/lib/push";
import { NOTIFY_FAILED, type NotifyResult } from "@/lib/push-notice";

// 먹이기 기록을 저장한 뒤 할 일 (S41a 기록하기 시트 · S43 홈 [먹였어요]가 같이 쓴다)
// 1) 테스트 숫자 record_created 2) 같은 집 사람에게 사실만 알림. 알림이 실패해도 기록은 그대로 둔다
// 돌려주는 것 (S73): 누구에게 알림을 보냈는지

export type FeedKind = "puree" | "meal" | "snack";
export type FeedFrom = "sheet" | "home_food_card";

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

// 남은 양 (S74): 지금 개수를 사실로만. 고르지 않았거나 읽지 못하면 붙이지 않는다
async function leftWord(foodId: string | null) {
  if (!foodId) return "";
  const supabase = await createClient();
  const { data } = await supabase.from("prepared_foods").select("count").eq("id", foodId).maybeSingle();
  if (!data) return "";
  return data.count > 0 ? ` · ${data.count}개 남았어요` : " · 남은 건 없어요";
}

export async function afterFeedSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  kind: FeedKind;
  recordId: string;
  menu: string | null;
  /** 준비된 이유식을 골랐으면 그 이유식. 알림에 남은 양을 붙인다 (S74) */
  foodId: string | null;
  fedAt: Date;
  savedAt: number;
  from: FeedFrom;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();

  // 테스트 숫자 (Q13): 종류, 어디서 기록했나, 먹인 시각과 저장 시각의 차이(분)
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      from: input.from,
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      with_food: input.foodId !== null,
      delay_min: Math.max(0, Math.round((input.savedAt - input.fedAt.getTime()) / 60_000)),
    },
  });

  // "아빠가 14:20에 하윤이에게 소고기죽을 먹였어요 · 2개 남았어요" (아이가 둘 이상이면 아이 이름, 준비된 이유식이면 남은 양)
  try {
    const [{ data: kids }, left] = await Promise.all([
      supabase.from("children").select("id, nickname").is("deleted_at", null),
      leftWord(input.foodId),
    ]);
    const child = kids?.find((k) => k.id === input.childId);
    const toChild = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)}에게 ` : "";
    const what = input.menu ?? KIND_WORD[input.kind];
    return await notifyHousehold(input.householdId, input.userId, "puree_meal", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.fedAt)}에 ${toChild}${withObject(what)} 먹였어요${left}`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 먹이기 기록 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// ── 시작·끝 기록 (S16 모유, S17에서 분유를 더한다) ─────────────────────
// 시작과 끝마다 알림, 쪽 바꾸기는 알림 없음 (Q21-6). 다음 시점·지시 문구는 쓰지 않는다 (지킬 것 3)

export type TimerKind = "breast" | "formula";
const TIMER_WORD: Record<TimerKind, string> = { breast: "모유 수유", formula: "분유" };
export type Side = "left" | "right";

// 아이가 둘 이상이면 "하윤이에게 "
async function toChildWord(childId: string) {
  const supabase = await createClient();
  const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
  const child = kids?.find((k) => k.id === childId);
  return (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)}에게 ` : "";
}

export async function afterTimerStarted(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  kind: TimerKind;
  /** 모유만 (분유는 null) */
  side: Side | null;
  recordId: string;
  startedAt: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  // 테스트 숫자: 기록 하나가 생긴 것 (S41b mode ongoing) + 타이머 시작
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      mode: "ongoing",
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.startedAt.getTime()) / 60_000)),
    },
  });
  await supabase.rpc("log_event", {
    event_name: "timer_started",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      ...(input.side ? { side: input.side } : {}),
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.startedAt.getTime()) / 60_000)),
    },
  });

  // "엄마가 14:00에 하윤이에게 모유 수유를 시작했어요" / "아빠가 15:10에 분유를 시작했어요"
  try {
    return await notifyHousehold(input.householdId, input.userId, input.kind, {
      body: `${withSubject(input.displayName)} ${koreaTime(input.startedAt)}에 ${await toChildWord(input.childId)}${withObject(TIMER_WORD[input.kind])} 시작했어요`,
      url: "/",
      tag: `timer-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 수유 시작 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

export async function afterSideSwitched(recordId: string, side: Side) {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "timer_side_switched",
    event_props: { record_id: recordId, side },
  });
}

export async function afterTimerEnded(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  kind: TimerKind;
  recordId: string;
  startedAt: Date;
  endedAt: Date;
  /** 시작한 사람 (S71): 다른 사람이 대신 끝냈으면 알림에 두 사람을 모두 쓴다 */
  startedBy: string;
  /** 분유 ml (S17) */
  ml?: number | null;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  const samePerson = input.startedBy === input.userId;
  await supabase.rpc("log_event", {
    event_name: "timer_ended",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      same_person: samePerson,
      minutes: Math.max(0, Math.round((input.endedAt.getTime() - input.startedAt.getTime()) / 60_000)),
      ...(input.ml ? { ml: input.ml } : {}),
    },
  });

  // "엄마가 하윤이에게 모유 수유를 끝냈어요 (14:00~14:20)" / "아빠가 분유 120ml를 먹였어요 (15:10~15:25)"
  // 시작 알림과 tag를 달리해 따로 울리게 한다
  try {
    const range = `(${koreaTime(input.startedAt)}~${koreaTime(input.endedAt)})`;
    const toChild = await toChildWord(input.childId);
    let starter = "";
    if (!samePerson) {
      const { data } = await supabase
        .from("members")
        .select("display_name")
        .eq("household_id", input.householdId)
        .eq("user_id", input.startedBy)
        .maybeSingle<{ display_name: string }>();
      starter = data?.display_name ?? "다른 사람";
    }
    // 대신 끝냈을 때: "아빠가 하윤이에게 시작한 분유를 엄마가 끝냈어요 (15:10~15:25 · 120ml)"
    const body = !samePerson
      ? `${withSubject(starter)} ${toChild}시작한 ${withObject(TIMER_WORD[input.kind])} ${withSubject(input.displayName)} 끝냈어요 (${koreaTime(input.startedAt)}~${koreaTime(input.endedAt)}${input.ml ? ` · ${input.ml}ml` : ""})`
      : input.kind === "formula"
        ? `${withSubject(input.displayName)} ${toChild}${input.ml ? `분유 ${input.ml}ml를` : "분유를"} 먹였어요 ${range}`
        : `${withSubject(input.displayName)} ${toChild}${withObject(TIMER_WORD[input.kind])} 끝냈어요 ${range}`;
    return await notifyHousehold(input.householdId, input.userId, input.kind, {
      body,
      url: "/",
      tag: `timer-end-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 수유 끝 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// [다 먹었어요] (S41b): 시작 · 끝을 한 번에 남겼을 때. 알림은 한 번만
// "엄마가 13:50~14:05에 은우에게 분유 160ml를 먹였어요" / "…에 모유 수유를 했어요" [제안]
export async function afterFinishedFeedSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  kind: TimerKind;
  side: Side | "both" | null;
  ml: number | null;
  recordId: string;
  startedAt: Date;
  endedAt: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      mode: "finished",
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      ...(input.side ? { side: input.side } : {}),
      ...(input.ml ? { ml: input.ml } : {}),
      minutes: Math.round((input.endedAt.getTime() - input.startedAt.getTime()) / 60_000),
      delay_min: Math.max(0, Math.round((input.savedAt - input.endedAt.getTime()) / 60_000)),
    },
  });

  try {
    const range = `${koreaTime(input.startedAt)}~${koreaTime(input.endedAt)}`;
    const toChild = await toChildWord(input.childId);
    const what =
      input.kind === "formula"
        ? `${input.ml ? `분유 ${input.ml}ml를` : "분유를"} 먹였어요`
        : "모유 수유를 했어요";
    return await notifyHousehold(input.householdId, input.userId, input.kind, {
      body: `${withSubject(input.displayName)} ${range}에 ${toChild}${what}`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 다 먹었어요 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 기저귀 (S20): record_created + 알림 "아빠가 15:30에 기저귀를 갈았어요 (대변)".
// 아이가 둘 이상이면 "아빠가 15:30에 은우 기저귀를 갈았어요 (대변)" [가정]. 색 · 상태는 알림에 넣지 않는다
const DIAPER_WORD = { pee: "소변", poo: "대변", both: "소변·대변" } as const;

export async function afterDiaperSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  type: keyof typeof DIAPER_WORD;
  color: string | null;
  texture: string | null;
  blood?: boolean;
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "diaper",
      type: input.type,
      ...(input.color ? { color: input.color } : {}),
      ...(input.texture ? { texture: input.texture } : {}),
      ...(input.blood ? { blood: true } : {}),
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const whose = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)} ` : "";
    return await notifyHousehold(input.householdId, input.userId, "diaper", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${whose}기저귀를 갈았어요 (${DIAPER_WORD[input.type]})`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 기저귀 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 투약 (S23): 알림 "엄마가 14:20에 해열제 4ml를 먹였어요". 아이가 둘 이상이면 "은우에게"를 붙인다.
// 약 추천 · 용량 안내 · 다음 투약 가능 시간은 쓰지 않는다 (지킬 것 3)
export async function afterMedicineSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  name: string;
  amount: number;
  unit: string;
  /** "해열제 4ml" */
  label: string;
  /** 단위 읽는 소리에 맞춘 "을/를" */
  objectParticle: string;
  /** 어떻게 남겼나: 약 버튼 · [고치기] · [새 약] */
  via: string;
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "medicine",
      unit: input.unit,
      via: input.via,
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const toWhom = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)}에게 ` : "";
    return await notifyHousehold(input.householdId, input.userId, "medicine", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${toWhom}${input.label}${input.objectParticle} 먹였어요`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 투약 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 수면 (S22): 알림 "은우가 13:10에 잠들었어요 (엄마)" / "은우가 14:30에 깼어요 (아빠)". 다음 잠 시간 같은 예측은 쓰지 않는다
async function childSubject(childId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("children").select("nickname").eq("id", childId).maybeSingle();
  return withSubject(data?.nickname ? callingName(data.nickname) : "아이");
}

export async function afterSleepStarted(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  recordId: string;
  startedAt: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  const delay = Math.max(0, Math.round((input.savedAt - input.startedAt.getTime()) / 60_000));
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "sleep",
      mode: "ongoing",
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: delay,
    },
  });
  await supabase.rpc("log_event", {
    event_name: "timer_started",
    event_props: { record_id: input.recordId, kind: "sleep", delay_min: delay },
  });
  try {
    return await notifyHousehold(input.householdId, input.userId, "sleep", {
      body: `${await childSubject(input.childId)} ${koreaTime(input.startedAt)}에 잠들었어요 (${input.displayName})`,
      url: "/",
      tag: `sleep-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 잠 시작 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

export async function afterSleepEnded(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  recordId: string;
  startedAt: Date;
  endedAt: Date;
  startedBy: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "timer_ended",
    event_props: {
      record_id: input.recordId,
      kind: "sleep",
      by: "wake_button",
      same_person: input.startedBy === input.userId,
      minutes: Math.round((input.endedAt.getTime() - input.startedAt.getTime()) / 60_000),
    },
  });
  try {
    return await notifyHousehold(input.householdId, input.userId, "sleep", {
      body: `${await childSubject(input.childId)} ${koreaTime(input.endedAt)}에 깼어요 (${input.displayName})`,
      url: "/",
      tag: `sleep-end-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 잠 끝 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 활동 (S25): 알림 "아빠가 15:30에 하윤이를 목욕시켰어요 (15분)". 활동은 문장에 아이가 꼭 들어가므로
// 아이가 하나여도 이름을 넣는다(slices.md 예시). 걸린 시간을 적었을 때만 "(15분)"
const ACTIVITY_SENTENCE: Record<string, (name: string) => string> = {
  bath: (name) => `${withObject(name)} 목욕시켰어요`,
  play: (name) => `${withAnd(name)} 놀았어요`,
  tummy: (name) => `${name} 터미타임을 했어요`,
  walk: (name) => `${withAnd(name)} 산책·외출했어요`,
  other: (name) => `${name} 활동을 남겼어요`,
};

export async function afterActivitySaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  type: string;
  minutes: number | null;
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "activity",
      type: input.type,
      with_minutes: input.minutes !== null,
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: child } = await supabase
      .from("children")
      .select("nickname")
      .eq("id", input.childId)
      .maybeSingle();
    const name = callingName(child?.nickname ?? "아이");
    const sentence = (ACTIVITY_SENTENCE[input.type] ?? ACTIVITY_SENTENCE.other)(name);
    const minutes = input.minutes ? ` (${input.minutes}분)` : "";
    return await notifyHousehold(input.householdId, input.userId, "activity", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${sentence}${minutes}`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 활동 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 노트 (S25): 알림 "엄마가 15:30에 노트를 남겼어요". 글 내용은 알림에 넣지 않는다. 아이가 둘 이상이면 "은우 노트"
export async function afterNoteSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  length: number;
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "note",
      length: input.length,
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const whose = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)} ` : "";
    return await notifyHousehold(input.householdId, input.userId, "note", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${whose}노트를 남겼어요`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 노트 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

// 체온 (S30d, Q51): "엄마가 14:20에 체온을 쟀어요 (37.8℃)". 판정 글(열 · 정상)은 쓰지 않는다
// 진료 신호는 알림으로 보내지 않고 홈 카드로만 보인다 [가정: 재촉 푸시 없음 Q33을 따른다]
// 성장 (S24): 값은 알림에 넣지 않고 무엇을 쟀는지만 (판정 글 없음)
const GROWTH_WORD = { height_cm: "키", weight_kg: "몸무게", head_cm: "머리둘레" } as const;

export async function afterGrowthSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  measured: (keyof typeof GROWTH_WORD)[];
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "growth",
      from: "sheet",
      measured: input.measured,
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const whose = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)} ` : "";
    const what = input.measured.map((m) => GROWTH_WORD[m]).join("·");
    return await notifyHousehold(input.householdId, input.userId, "growth", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${whose}${withObject(what)} 쟀어요`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 성장 알림 실패", e);
    return NOTIFY_FAILED;
  }
}

export async function afterTemperatureSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  celsius: number;
  recordId: string;
  at: Date;
  savedAt: number;
  timeChip?: string;
}): Promise<NotifyResult> {
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: "temperature",
      from: "sheet",
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      delay_min: Math.max(0, Math.round((input.savedAt - input.at.getTime()) / 60_000)),
    },
  });

  try {
    const { data: kids } = await supabase.from("children").select("id, nickname").is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const whose = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)} ` : "";
    return await notifyHousehold(input.householdId, input.userId, "temperature", {
      body: `${withSubject(input.displayName)} ${koreaTime(input.at)}에 ${whose}체온을 쟀어요 (${input.celsius.toFixed(1)}℃)`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 체온 알림 실패", e);
    return NOTIFY_FAILED;
  }
}
