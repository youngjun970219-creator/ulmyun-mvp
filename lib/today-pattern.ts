// 홈 "오늘 패턴" 원형 (S31a, docs/11 3-5 · decisions Q23).
// 오늘(한국 시간 0시~24시) 기록을 원형 시계 자리(0시부터 지난 분)로 바꾼다. 기록된 사실만 그린다.
// - 자정을 넘은 기록은 오늘 원형에 0시 이후 부분만 그린다(12/21 사용자 결정). 요약 숫자는 시작한 날로 센다(Q12 #10)
// - 다음 시점 · 예측선은 없다 (지킬 것 3)
import { recordSummary, recordTimeText } from "@/lib/record-text";

export type PatternGroup = "sleep" | "feed" | "meal" | "diaper" | "medicine";

export const PATTERN_KINDS: Record<PatternGroup, string[]> = {
  sleep: ["sleep"],
  feed: ["breast", "formula"],
  meal: ["puree", "meal", "snack"],
  diaper: ["diaper"],
  medicine: ["medicine"],
};

// 종류별 이름 · 색 (오늘 패턴 S31 · 7일 띠 S55a 함께 씀)
export const PATTERN_NAME: Record<PatternGroup, string> = {
  sleep: "잠",
  feed: "수유",
  meal: "이유식 · 밥",
  diaper: "기저귀",
  medicine: "약",
};

// 종류별 색 [가정]. 경고에 쓰는 빨강은 쓰지 않는다
export const PATTERN_COLOR: Record<PatternGroup, string> = {
  sleep: "#7b8fd6",
  feed: "#ee6f57",
  meal: "#e8a33d",
  diaper: "#4fb0a5",
  medicine: "#a27bd0",
};

export const PATTERN_RECORD_KINDS = Object.values(PATTERN_KINDS).flat();

const GROUP_OF: Record<string, PatternGroup> = Object.fromEntries(
  Object.entries(PATTERN_KINDS).flatMap(([group, kinds]) => kinds.map((k) => [k, group as PatternGroup])),
);

export type PatternRow = {
  id: string;
  child_id: string | null;
  kind: string;
  started_at: string;
  ended_at: string | null;
  menu: string | null;
  memo: string | null;
  detail: Record<string, unknown> | null;
  created_by: string;
};

export type PatternItem = {
  id: string;
  /** 기록 종류 (칩을 누르면 먹이기는 시트, 나머지는 기록 화면으로 연다, S31b) */
  kind: string;
  group: PatternGroup;
  /** 오늘 0시부터 지난 분 (0~1440). 어제 시작한 것은 0 */
  startMin: number;
  /** 끝난 분. 진행 중이면 null(화면에서 지금까지 그림). 점 종류는 startMin과 같다 */
  endMin: number | null;
  /** 오늘 시작했는지 (요약 숫자는 오늘 시작한 것만 센다) */
  startedToday: boolean;
  time: string;
  /** 타임라인 칩 시각 "14:20" (시작 시각, S31b) */
  clock: string;
  text: string;
  by: string;
  ml: number | null;
  minutes: number | null;
  diaperType: string | null;
};

const MINUTE = 60000;
const CLOCK = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// rows: 어제 0시 이후 시작한 기록(같은 아이). 오늘 0시 전에 끝난 것은 뺀다
export function toPatternItems(
  rows: PatternRow[],
  dayStartIso: string,
  nameOf: (userId: string) => string,
  healthConsent: boolean,
): PatternItem[] {
  const dayStart = new Date(dayStartIso).getTime();
  const dayEnd = dayStart + 1440 * MINUTE;
  const items: PatternItem[] = [];

  for (const r of rows) {
    const group = GROUP_OF[r.kind];
    if (!group) continue;
    // 기저귀 · 약은 건강 정보에 동의한 사람만 본다 (Q14)
    if (!healthConsent && (group === "diaper" || group === "medicine")) continue;

    const start = new Date(r.started_at).getTime();
    const end = r.ended_at ? new Date(r.ended_at).getTime() : null;
    const isSpan = group === "sleep" || group === "feed";
    if (start >= dayEnd) continue;
    if (start < dayStart) {
      // 어제 시작: 기간 기록이 오늘까지 이어진 것만 (끝났으면 오늘 0시 뒤에 끝나야 함)
      if (!isSpan) continue;
      if (end !== null && end <= dayStart) continue;
    }

    const startMin = Math.max(0, (start - dayStart) / MINUTE);
    const endMin = isSpan ? (end === null ? null : Math.min(1440, (end - dayStart) / MINUTE)) : startMin;
    const d = r.detail ?? {};
    const ml = typeof d.ml === "number" ? d.ml : typeof d.ml === "string" && d.ml !== "" ? Number(d.ml) : null;

    items.push({
      id: r.id,
      kind: r.kind,
      group,
      startMin,
      endMin,
      startedToday: start >= dayStart,
      time: recordTimeText(r),
      clock: CLOCK.format(new Date(r.started_at)),
      text: recordSummary(r),
      by: nameOf(r.created_by),
      ml: r.kind === "formula" ? ml : null,
      minutes: isSpan && end !== null ? Math.round((end - start) / MINUTE) : null,
      diaperType: group === "diaper" && typeof d.type === "string" ? d.type : null,
    });
  }
  return items.sort((a, b) => a.startMin - b.startMin);
}
