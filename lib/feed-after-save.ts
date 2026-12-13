import "server-only";
import { createClient } from "@/lib/supabase/server";
import { callingName, withObject, withSubject } from "@/lib/names";
import { notifyHousehold } from "@/lib/push";

// 먹이기 기록을 저장한 뒤 할 일 (S41a 기록하기 시트 · S43 홈 [먹였어요]가 같이 쓴다)
// 1) 테스트 숫자 record_created 2) 같은 집 사람에게 사실만 알림. 알림이 실패해도 기록은 그대로 둔다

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

export async function afterFeedSaved(input: {
  householdId: string;
  userId: string;
  displayName: string;
  childId: string;
  kind: FeedKind;
  recordId: string;
  menu: string | null;
  withFood: boolean;
  fedAt: Date;
  savedAt: number;
  from: FeedFrom;
  timeChip?: string;
}) {
  const supabase = await createClient();

  // 테스트 숫자 (Q13): 종류, 어디서 기록했나, 먹인 시각과 저장 시각의 차이(분)
  await supabase.rpc("log_event", {
    event_name: "record_created",
    event_props: {
      record_id: input.recordId,
      kind: input.kind,
      from: input.from,
      ...(input.timeChip ? { time_chip: input.timeChip } : {}),
      with_food: input.withFood,
      delay_min: Math.max(0, Math.round((input.savedAt - input.fedAt.getTime()) / 60_000)),
    },
  });

  // "아빠가 14:20에 하윤이에게 소고기죽을 먹였어요" (아이가 둘 이상이면 아이 이름)
  try {
    const { data: kids } = await supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null);
    const child = kids?.find((k) => k.id === input.childId);
    const toChild = (kids?.length ?? 0) > 1 && child ? `${callingName(child.nickname)}에게 ` : "";
    const what = input.menu ?? KIND_WORD[input.kind];
    await notifyHousehold(input.householdId, input.userId, {
      body: `${withSubject(input.displayName)} ${koreaTime(input.fedAt)}에 ${toChild}${withObject(what)} 먹였어요`,
      url: "/",
      tag: `record-${input.recordId}`,
    });
  } catch (e) {
    console.error("[push] 먹이기 기록 알림 실패", e);
  }
}
