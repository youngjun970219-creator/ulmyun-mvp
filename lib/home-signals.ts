import "server-only";
import { createClient } from "@/lib/supabase/server";
import { childAge } from "@/lib/age";
import { todayInKorea } from "@/lib/korea-date";
import { mustRead } from "@/lib/must-read";
import { findSignals, type CareSignal, type CareSignalRule, type SignalRecord } from "@/lib/care-signals";

// 홈 진료 신호 (S30d, decisions.md Q51): 아이마다 지난 24시간 기록으로 진료 신호를 계산한다
// - 체온을 저장하면 홈으로 돌아오므로 다음 화면에서 바로 보인다 (완료 조건 "바로 홈 카드")
// - 기저귀 간격은 마지막 소변 기저귀부터 지금까지도 센다(잠잔 시간은 뺀다)
// - 열이 이어진 날을 세려고 7일 기록을 읽는다. 체온 · 기저귀 · 잠만 읽는다
// - 같은 집 구성원만: records · care_signals는 RLS가 막는다
const WEEK_MS = 7 * 24 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

export async function getHomeSignals(
  householdId: string,
  children: { id: string; birth_date: string }[],
  now: number,
): Promise<Record<string, CareSignal[]>> {
  if (children.length === 0) return {};
  const supabase = await createClient();
  const [rulesRead, recordsRead] = await Promise.all([
    supabase
      .from("care_signals")
      .select("code, level, kind, from_month, to_month, threshold, message, source_name, source_url")
      .returns<CareSignalRule[]>(),
    supabase
      .from("records")
      .select("child_id, kind, started_at, ended_at, detail")
      .eq("household_id", householdId)
      .is("deleted_at", null)
      .in("kind", ["temperature", "diaper", "sleep"])
      .gte("started_at", new Date(now - WEEK_MS).toISOString())
      .returns<(SignalRecord & { child_id: string })[]>(),
  ]);

  mustRead(rulesRead, recordsRead);
  const rules = rulesRead.data;
  const records = recordsRead.data;

  const today = todayInKorea();
  const out: Record<string, CareSignal[]> = {};
  for (const child of children) {
    const months = childAge(child.birth_date, today)?.months;
    if (months === undefined || months === null) continue;
    const mine = (records ?? []).filter((r) => r.child_id === child.id);
    const signals = findSignals(rules ?? [], months, mine, { from: now - DAY_MS, to: now }, true);
    if (signals.length) out[child.id] = signals;
  }
  return out;
}
