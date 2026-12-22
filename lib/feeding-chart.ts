// 기록 모아보기 › 그래프: 수유량 변화 (S32, decisions Q23). 날짜별 합계 사실만. 평균 · 비교 문장 없음.
// 시작한 날(한국 시간)로 센다 (decisions #10)
import { koreaDayOfIso } from "@/lib/record-text";

export type FeedingRow = {
  kind: string;
  started_at: string;
  ended_at: string | null;
  detail: Record<string, unknown> | null;
};

export type FeedingDay = {
  formulaMl: number;
  formulaCount: number;
  pumpMl: number;
  breastMinutes: number;
  breastCount: number;
  mealCount: number;
};

export const FEEDING_CHART_KINDS = [
  "breast",
  "formula",
  "pump",
  "puree",
  "meal",
  "snack",
];

function mlOf(detail: Record<string, unknown> | null) {
  const ml = detail?.ml;
  const n =
    typeof ml === "number"
      ? ml
      : typeof ml === "string" && ml !== ""
        ? Number(ml)
        : 0;
  return Number.isFinite(n) ? n : 0;
}

export function dailyFeeding(rows: FeedingRow[], days: string[]): FeedingDay[] {
  const index = new Map(days.map((d, i) => [d, i]));
  const out: FeedingDay[] = days.map(() => ({
    formulaMl: 0,
    formulaCount: 0,
    pumpMl: 0,
    breastMinutes: 0,
    breastCount: 0,
    mealCount: 0,
  }));
  for (const r of rows) {
    const i = index.get(koreaDayOfIso(r.started_at));
    if (i === undefined) continue;
    const day = out[i];
    if (r.kind === "formula") {
      day.formulaCount += 1;
      day.formulaMl += mlOf(r.detail);
    } else if (r.kind === "pump") day.pumpMl += mlOf(r.detail);
    else if (r.kind === "breast") {
      day.breastCount += 1;
      if (r.ended_at) {
        const minutes =
          (new Date(r.ended_at).getTime() - new Date(r.started_at).getTime()) /
          60000;
        day.breastMinutes += Math.max(0, minutes);
      }
    } else day.mealCount += 1;
  }
  for (const d of out) d.breastMinutes = Math.round(d.breastMinutes);
  return out;
}
