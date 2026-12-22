// 기록 모아보기 › 그래프: 수면 · 기저귀 (S33, decisions Q23). 날짜별 합계 사실만. 평균 · 판정 문장 없음.
// 자정을 넘긴 잠도 시작한 날(한국 시간)로 센다 (decisions #10)
import { koreaDayOfIso } from "@/lib/record-text";

export type SleepDiaperRow = {
  kind: string;
  started_at: string;
  ended_at: string | null;
  detail: Record<string, unknown> | null;
};

export type SleepDiaperDay = {
  /** 끝난 잠만 더한 분. 자는 중인 것은 횟수에만 들어간다 */
  sleepMinutes: number;
  sleepCount: number;
  /** "둘 다"는 소변과 대변에 하나씩 */
  pee: number;
  poo: number;
};

export function dailySleepDiaper(rows: SleepDiaperRow[], days: string[]): SleepDiaperDay[] {
  const index = new Map(days.map((d, i) => [d, i]));
  const out: SleepDiaperDay[] = days.map(() => ({ sleepMinutes: 0, sleepCount: 0, pee: 0, poo: 0 }));
  for (const r of rows) {
    const i = index.get(koreaDayOfIso(r.started_at));
    if (i === undefined) continue;
    const day = out[i];
    if (r.kind === "sleep") {
      day.sleepCount += 1;
      if (r.ended_at) {
        const minutes = (new Date(r.ended_at).getTime() - new Date(r.started_at).getTime()) / 60000;
        day.sleepMinutes += Math.max(0, minutes);
      }
    } else if (r.kind === "diaper") {
      const type = r.detail?.type;
      if (type === "pee" || type === "both") day.pee += 1;
      if (type === "poo" || type === "both") day.poo += 1;
    }
  }
  for (const d of out) d.sleepMinutes = Math.round(d.sleepMinutes);
  return out;
}
