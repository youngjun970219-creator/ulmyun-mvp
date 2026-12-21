// 기록 모아보기 · 생활 패턴 7일 띠 (S55a, docs/11 6-3 · decisions Q23). 기록된 사실만 그린다.
// - 날짜마다 0시~24시 세로 띠. 잠 · 수유는 시작~끝 구간, 이유식 · 기저귀 · 약은 시각 점
// - 자정을 넘긴 잠 · 수유는 시작한 날 띠 끝에서 다음 날 띠 0시로 이어 그린다
// - 진행 중이면 지금까지. 예측선 · "다음" 없음 (지킬 것 3)
import { PATTERN_KINDS, type PatternGroup } from "@/lib/today-pattern";

const GROUP_OF: Record<string, PatternGroup> = Object.fromEntries(
  Object.entries(PATTERN_KINDS).flatMap(([group, kinds]) =>
    kinds.map((k) => [k, group as PatternGroup]),
  ),
);

export type WeekRow = {
  id: string;
  kind: string;
  started_at: string;
  ended_at: string | null;
};

export type WeekSpan = {
  id: string;
  group: "sleep" | "feed";
  fromMin: number;
  toMin: number;
};
export type WeekDot = { id: string; group: PatternGroup; atMin: number };
export type WeekDay = { day: string; spans: WeekSpan[]; dots: WeekDot[] };

const MINUTE = 60000;
const DAY_MS = 1440 * MINUTE;

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayStartMs(day: string) {
  return new Date(`${day}T00:00:00+09:00`).getTime();
}

// days: 오래된 날부터 순서대로. rows: 첫날 하루 전 0시 이후 시작한 기록(같은 아이). 진행 중인 것은 지금(요청 시점)까지
export function toWeekDays(
  rows: WeekRow[],
  days: string[],
  healthConsent: boolean,
): { days: WeekDay[]; groups: PatternGroup[] } {
  const nowMs = Date.now();
  const out: WeekDay[] = days.map((day) => ({ day, spans: [], dots: [] }));
  const seen = new Set<PatternGroup>();

  for (const r of rows) {
    const group = GROUP_OF[r.kind];
    if (!group) continue;
    // 기저귀 · 약은 건강 정보에 동의한 사람만 본다 (Q14)
    if (!healthConsent && (group === "diaper" || group === "medicine"))
      continue;
    const start = new Date(r.started_at).getTime();

    if (group === "sleep" || group === "feed") {
      const end = r.ended_at
        ? new Date(r.ended_at).getTime()
        : Math.max(start, nowMs);
      days.forEach((day, i) => {
        const ds = dayStartMs(day);
        const from = Math.max(start, ds);
        const to = Math.min(end, ds + DAY_MS);
        // 끝과 시작이 같은 수유도 그 날 시작했으면 보이게 (from === to 허용)
        if (from > to || (from === to && (start < ds || start >= ds + DAY_MS)))
          return;
        out[i].spans.push({
          id: r.id,
          group,
          fromMin: (from - ds) / MINUTE,
          toMin: (to - ds) / MINUTE,
        });
        seen.add(group);
      });
      continue;
    }

    days.forEach((day, i) => {
      const ds = dayStartMs(day);
      if (start < ds || start >= ds + DAY_MS) return;
      out[i].dots.push({ id: r.id, group, atMin: (start - ds) / MINUTE });
      seen.add(group);
    });
  }

  const order: PatternGroup[] = ["sleep", "feed", "meal", "diaper", "medicine"];
  return { days: out, groups: order.filter((g) => seen.has(g)) };
}
