// 진료 신호 판정 (S30d, decisions.md Q51). 서버 고정 규칙: 숫자는 DB care_signals 표에서, 판정은 이 코드가 한다.
// AI는 판정하지 않는다. 홈 카드(최근 24시간)와 편지 칸 7(그날 하루)이 같은 함수를 쓴다
// - 체온: 그 시간 안 기록 중 가장 높은 값이 기준 이상이면. 잰 곳은 묻지 않는다(12/14 사용자 결정)
// - 열이 이어진 날: 38℃ 이상 기록이 있는 날(한국 날짜)이 끝 날짜(또는 그 전날)까지 며칠 이어졌나
// - 소변 기저귀 간격: 소변 · 둘 다 기록 사이의 시간에서 잠 기록이 겹친 시간을 뺀다(12/14 사용자 결정 "늘 보되 잠은 빼기")
//   홈에서는 마지막 소변 기저귀부터 지금까지도 본다. 단 마지막 소변 기저귀가 24시간 안일 때만 [가정]
// - 혈변: 기저귀 기록의 "피 · 점액이 보여요"(detail.blood)

export type CareSignalRule = {
  code: string;
  level: "emergency" | "visit";
  kind: "temperature" | "fever_days" | "wet_gap" | "blood_stool";
  from_month: number;
  to_month: number | null;
  threshold: number | string | null;
  message: string;
  source_name: string;
  source_url: string;
};

export type SignalRecord = {
  kind: string;
  started_at: string;
  ended_at: string | null;
  detail: Record<string, unknown> | null;
};

export type CareSignal = {
  code: string;
  level: CareSignalRule["level"];
  message: string;
  /** 기록에서 찾은 근거: "23:02 38.2℃" */
  evidence: string;
  source_name: string;
  source_url: string;
};

export const FEVER_CELSIUS = 38;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayClock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const koreaClock = (iso: string) => clock.format(new Date(iso));
const koreaDay = (ms: number) => new Date(ms + 9 * HOUR).toISOString().slice(0, 10);
const ms = (iso: string) => new Date(iso).getTime();

export function celsiusOf(r: SignalRecord): number | null {
  if (r.kind !== "temperature") return null;
  const c = Number(r.detail?.celsius);
  return Number.isFinite(c) ? c : null;
}

export const isWetDiaper = (r: SignalRecord) =>
  r.kind === "diaper" && (r.detail?.type === "pee" || r.detail?.type === "both");

export const hasBlood = (r: SignalRecord) => r.kind === "diaper" && r.detail?.blood === true;

function hoursText(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

// 두 시각 사이에서 잠 기록이 겹친 시간(ms). 끝 안 누른 잠은 untilMs까지로 본다
function sleepOverlap(sleeps: SignalRecord[], a: number, b: number, untilMs: number) {
  const spans = sleeps
    .map((s) => [Math.max(a, ms(s.started_at)), Math.min(b, s.ended_at ? ms(s.ended_at) : untilMs)] as const)
    .filter(([x, y]) => y > x)
    .sort((p, q) => p[0] - q[0]);
  let total = 0;
  let cursor = a;
  for (const [x, y] of spans) {
    const start = Math.max(x, cursor);
    if (y > start) {
      total += y - start;
      cursor = y;
    }
  }
  return total;
}

/**
 * window: [from, to) 시각(ms). records는 window보다 앞선 기록(지난 7일 정도)도 함께 넘긴다
 * (열이 이어진 날 · 기저귀 간격을 세려고). untilNow: 홈 카드처럼 to가 "지금"이면 true
 */
export function findSignals(
  rules: CareSignalRule[],
  months: number,
  records: SignalRecord[],
  window: { from: number; to: number },
  untilNow = false,
): CareSignal[] {
  const inAge = (r: CareSignalRule) => r.from_month <= months && (r.to_month === null || months <= r.to_month);
  const sorted = [...records].sort((a, b) => ms(a.started_at) - ms(b.started_at));
  const inWindow = (r: SignalRecord) => ms(r.started_at) >= window.from && ms(r.started_at) < window.to;
  const out: CareSignal[] = [];
  const push = (rule: CareSignalRule, evidence: string) =>
    out.push({
      code: rule.code,
      level: rule.level,
      message: rule.message,
      evidence,
      source_name: rule.source_name,
      source_url: rule.source_url,
    });

  const temps = sorted
    .filter(inWindow)
    .map((r) => ({ r, c: celsiusOf(r) }))
    .filter((t): t is { r: SignalRecord; c: number } => t.c !== null);
  const highest = temps.reduce<(typeof temps)[number] | null>((m, t) => (!m || t.c > m.c ? t : m), null);

  for (const rule of rules.filter(inAge)) {
    const threshold = rule.threshold === null ? null : Number(rule.threshold);

    if (rule.kind === "temperature" && highest && threshold !== null && highest.c >= threshold) {
      push(rule, `${dayClock.format(new Date(highest.r.started_at))} ${highest.c.toFixed(1)}℃`);
    }

    if (rule.kind === "fever_days" && threshold !== null) {
      const feverDays = new Set(
        sorted
          .filter((r) => ms(r.started_at) < window.to && (celsiusOf(r) ?? 0) >= FEVER_CELSIUS)
          .map((r) => koreaDay(ms(r.started_at))),
      );
      const endDay = koreaDay(window.to - 1);
      const dayBefore = koreaDay(window.to - 1 - DAY);
      let cursor = feverDays.has(endDay) ? endDay : feverDays.has(dayBefore) ? dayBefore : null;
      let streak = 0;
      while (cursor && feverDays.has(cursor)) {
        streak += 1;
        cursor = koreaDay(new Date(`${cursor}T12:00:00+09:00`).getTime() - DAY);
      }
      if (streak >= threshold) push(rule, `기록상 38℃ 이상인 날 ${streak}일째`);
    }

    if (rule.kind === "wet_gap" && threshold !== null) {
      const wets = sorted.filter(isWetDiaper).map((r) => ms(r.started_at)).filter((t) => t < window.to);
      const sleeps = sorted.filter((r) => r.kind === "sleep");
      let worst: { from: number; awake: number } | null = null;
      const consider = (a: number, b: number) => {
        const awake = b - a - sleepOverlap(sleeps, a, b, window.to);
        if (awake > threshold * HOUR && (!worst || awake > worst.awake)) worst = { from: a, awake };
      };
      for (let i = 1; i < wets.length; i += 1) {
        // 두 번째 기록이 그 시간 안에 있고, 사이가 하루를 넘지 않을 때만(기록을 쉰 날은 빼려고) [가정]
        if (wets[i] >= window.from && wets[i] - wets[i - 1] <= DAY) consider(wets[i - 1], wets[i]);
      }
      const last = wets.at(-1);
      if (untilNow && last !== undefined && window.to - last <= DAY) consider(last, window.to);
      if (worst) {
        const w = worst as { from: number; awake: number };
        push(
          rule,
          `마지막 소변 기저귀 ${dayClock.format(new Date(w.from))} 뒤 잠을 뺀 ${hoursText(Math.floor(w.awake / 60_000))}`,
        );
      }
    }

    if (rule.kind === "blood_stool") {
      const blood = sorted.filter(inWindow).find(hasBlood);
      if (blood) push(rule, `${dayClock.format(new Date(blood.started_at))} 기저귀`);
    }
  }

  return out.sort((a, b) => Number(b.level === "emergency") - Number(a.level === "emergency"));
}
