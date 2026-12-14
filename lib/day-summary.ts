import { durationText } from "@/lib/elapsed";
import {
  ACTIVITY_TYPE_LABEL,
  type ActivityType,
  MEDICINE_UNIT_LABEL,
  medicineAmountText,
  type MedicineUnit,
} from "@/app/(tabs)/record/feed";

// 하루 피드백 사실 요약 (S29, Q17). 그날 남긴 기록을 세어 정해진 틀에 채운다.
// 사실만: 횟수 · 누가 · 메뉴 · ml · 시간 · 약 이름. "덜/많이", "~하세요", "다음"은 쓰지 않는다 (지킬 것 3)
// 하루 = 한국 시간 0시~24시에 시작한 기록. 자정을 넘긴 수유·잠은 시작한 날로 센다 (Q12 제안)
// S55b 기간 요약도 이 함수를 같이 쓴다

export type DayRecord = {
  child_id: string | null;
  kind: string;
  started_at: string;
  ended_at: string | null;
  menu: string | null;
  detail: Record<string, unknown> | null;
  memo: string | null;
  created_by: string;
};

type PersonCount = { name: string; count: number };

export type ChildDaySummary = {
  total: number;
  meals: { count: number; byPerson: PersonCount[]; menus: string[] } | null;
  breast: {
    count: number;
    /** 끝난 것 개수와, 끝난 것만 더한 분 */
    ended: number;
    minutes: number;
    left: number;
    right: number;
    both: number;
    byPerson: PersonCount[];
  } | null;
  formula: { count: number; ml: number; noMl: number; byPerson: PersonCount[] } | null;
  /** 끝 시각이 비어 있는 모유·분유 (진행 중 포함) */
  openFeeds: number;
  diaper: { count: number; pee: number; poo: number; both: number; byPerson: PersonCount[] } | null;
  sleep: { count: number; ended: number; minutes: number; open: number; byPerson: PersonCount[] } | null;
  medicines: { at: string; label: string; by: string }[];
  /** 활동 (S25): 종류별 횟수, 걸린 시간을 적은 것만 더한 분 */
  activity: {
    count: number;
    byType: { type: ActivityType; count: number }[];
    minutes: number;
    withMinutes: number;
    byPerson: PersonCount[];
  } | null;
  /** 노트 (S25) */
  notes: number;
  /** 노트를 뺀 기록에 붙은 메모 */
  memos: number;
};

const MEAL_KINDS = ["puree", "meal", "snack"];

function countBy(rows: DayRecord[], nameOf: (id: string) => string): PersonCount[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const name = nameOf(r.created_by);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

const ms = (iso: string) => new Date(iso).getTime();

// 모유 쪽별 시간: detail.sides [{side, at}] 사이를 잇고, 마지막 쪽은 끝 시각까지 (S16)
// [다 먹었어요] 양쪽(both)은 쪽을 나누지 않고 "양쪽"으로 센다 (S41b)
function breastSideMs(r: DayRecord): { left: number; right: number; both: number } {
  const out = { left: 0, right: 0, both: 0 };
  if (!r.ended_at) return out;
  const start = ms(r.started_at);
  const end = ms(r.ended_at);
  const detail = r.detail ?? {};
  if (detail.both === true) {
    out.both = end - start;
    return out;
  }
  const sides = Array.isArray(detail.sides)
    ? (detail.sides as { side?: unknown; at?: unknown }[]).filter(
        (s) => (s.side === "left" || s.side === "right") && typeof s.at === "string",
      )
    : [];
  if (sides.length === 0) return out;
  sides.forEach((s, i) => {
    const from = Math.max(start, ms(s.at as string));
    const to = i + 1 < sides.length ? Math.min(end, ms(sides[i + 1].at as string)) : end;
    if (to > from) out[s.side as "left" | "right"] += to - from;
  });
  return out;
}

const toMinutes = (value: number) => Math.round(value / 60000);

export function summarizeChildDay(
  rows: DayRecord[],
  nameOf: (userId: string) => string,
): ChildDaySummary {
  const sorted = [...rows].sort((a, b) => ms(a.started_at) - ms(b.started_at));
  const of = (kinds: string[]) => sorted.filter((r) => kinds.includes(r.kind));

  const meals = of(MEAL_KINDS);
  const breast = of(["breast"]);
  const formula = of(["formula"]);
  const diaper = of(["diaper"]);
  const sleep = of(["sleep"]);
  const medicine = of(["medicine"]);
  const activity = of(["activity"]);
  const notes = of(["note"]);

  const menus = [...new Set(meals.map((r) => r.menu).filter((m): m is string => !!m))];

  let breastSummary: ChildDaySummary["breast"] = null;
  if (breast.length > 0) {
    const sum = { left: 0, right: 0, both: 0 };
    for (const r of breast) {
      const s = breastSideMs(r);
      sum.left += s.left;
      sum.right += s.right;
      sum.both += s.both;
    }
    const total = breast
      .filter((r) => r.ended_at)
      .reduce((acc, r) => acc + (ms(r.ended_at!) - ms(r.started_at)), 0);
    breastSummary = {
      count: breast.length,
      ended: breast.filter((r) => r.ended_at).length,
      minutes: toMinutes(total),
      left: toMinutes(sum.left),
      right: toMinutes(sum.right),
      both: toMinutes(sum.both),
      byPerson: countBy(breast, nameOf),
    };
  }

  let formulaSummary: ChildDaySummary["formula"] = null;
  if (formula.length > 0) {
    const ended = formula.filter((r) => r.ended_at);
    const withMl = ended.filter((r) => typeof r.detail?.ml === "number");
    formulaSummary = {
      count: formula.length,
      ml: withMl.reduce((acc, r) => acc + (r.detail!.ml as number), 0),
      noMl: ended.length - withMl.length,
      byPerson: countBy(formula, nameOf),
    };
  }

  const diaperType = (r: DayRecord) => r.detail?.type;

  return {
    total: sorted.length,
    meals: meals.length
      ? { count: meals.length, byPerson: countBy(meals, nameOf), menus }
      : null,
    breast: breastSummary,
    formula: formulaSummary,
    openFeeds: [...breast, ...formula].filter((r) => !r.ended_at).length,
    diaper: diaper.length
      ? {
          count: diaper.length,
          pee: diaper.filter((r) => diaperType(r) === "pee").length,
          poo: diaper.filter((r) => diaperType(r) === "poo").length,
          both: diaper.filter((r) => diaperType(r) === "both").length,
          byPerson: countBy(diaper, nameOf),
        }
      : null,
    sleep: sleep.length
      ? {
          count: sleep.length,
          ended: sleep.filter((r) => r.ended_at).length,
          minutes: toMinutes(
            sleep
              .filter((r) => r.ended_at)
              .reduce((acc, r) => acc + (ms(r.ended_at!) - ms(r.started_at)), 0),
          ),
          open: sleep.filter((r) => !r.ended_at).length,
          byPerson: countBy(sleep, nameOf),
        }
      : null,
    medicines: medicine.map((r) => {
      const d = r.detail ?? {};
      const unit = d.unit as MedicineUnit | undefined;
      const amount = typeof d.amount === "number" ? d.amount : null;
      const name = typeof d.name === "string" ? d.name : "약";
      const label =
        amount !== null && unit && MEDICINE_UNIT_LABEL[unit]
          ? `${name} ${medicineAmountText(amount)}${MEDICINE_UNIT_LABEL[unit]}`
          : name;
      return { at: r.started_at, label, by: nameOf(r.created_by) };
    }),
    activity: activity.length
      ? {
          count: activity.length,
          byType: (Object.keys(ACTIVITY_TYPE_LABEL) as ActivityType[])
            .map((type) => ({
              type,
              count: activity.filter((r) => (r.detail?.type ?? "other") === type).length,
            }))
            .filter((t) => t.count > 0),
          minutes: activity.reduce(
            (acc, r) => acc + (typeof r.detail?.minutes === "number" ? r.detail.minutes : 0),
            0,
          ),
          withMinutes: activity.filter((r) => typeof r.detail?.minutes === "number").length,
          byPerson: countBy(activity, nameOf),
        }
      : null,
    notes: notes.length,
    memos: sorted.filter((r) => r.kind !== "note" && r.memo && r.memo.trim()).length,
  };
}

// ── 정해진 틀의 문장 ─────────────────────────────────────────

const koreaClock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// 1분이 안 되는 끝난 기록은 "0분" 대신 "1분 미만"
function minutesText(minutes: number) {
  return minutes === 0 ? "1분 미만" : durationText(minutes);
}

// 끝난 것이 있을 때만 " 총 N분"
function totalText(ended: number, minutes: number) {
  return ended ? ` 총 ${minutesText(minutes)}` : "";
}

function people(list: PersonCount[]) {
  return list.length ? ` (${list.map((p) => `${p.name} ${p.count}`).join(", ")})` : "";
}

/**
 * 요약 줄. isToday면 끝나지 않은 수유·잠을 "진행 중"으로, 지난 날이면 "끝 시각이 빠진"으로 적는다 [가정]
 */
export function summaryLines(s: ChildDaySummary, isToday: boolean): string[] {
  const lines: string[] = [];

  if (s.meals) {
    const menus = s.meals.menus.length ? ` · 메뉴: ${s.meals.menus.join(", ")}` : "";
    lines.push(`이유식·밥·간식 ${s.meals.count}번${people(s.meals.byPerson)}${menus}`);
  }

  if (s.breast) {
    const parts = [
      s.breast.left && `왼쪽 ${durationText(s.breast.left)}`,
      s.breast.right && `오른쪽 ${durationText(s.breast.right)}`,
      s.breast.both && `양쪽 ${durationText(s.breast.both)}`,
    ].filter(Boolean);
    lines.push(
      `모유 수유 ${s.breast.count}번${totalText(s.breast.ended, s.breast.minutes)}` +
        (parts.length ? ` (${parts.join(", ")})` : "") +
        people(s.breast.byPerson),
    );
  }

  if (s.formula) {
    const noMl = s.formula.noMl ? ` · 양 안 적음 ${s.formula.noMl}번` : "";
    lines.push(`분유 ${s.formula.count}번 ${s.formula.ml}ml${noMl}${people(s.formula.byPerson)}`);
  }

  if (s.breast || s.formula) {
    if (isToday) {
      if (s.openFeeds) lines.push(`진행 중인 수유 ${s.openFeeds}번`);
    } else {
      lines.push(`끝 시각이 빠진 수유 ${s.openFeeds}번`);
    }
  }

  if (s.diaper) {
    const parts = [
      s.diaper.pee && `소변 ${s.diaper.pee}`,
      s.diaper.poo && `대변 ${s.diaper.poo}`,
      s.diaper.both && `둘 다 ${s.diaper.both}`,
    ].filter(Boolean);
    lines.push(
      `기저귀 ${s.diaper.count}번` +
        (parts.length ? ` (${parts.join(", ")})` : "") +
        people(s.diaper.byPerson),
    );
  }

  if (s.sleep) {
    const open = s.sleep.open
      ? isToday
        ? ` · 지금 자는 중`
        : ` · 끝 시각이 빠진 잠 ${s.sleep.open}번`
      : "";
    lines.push(
      `잠 ${s.sleep.count}번${totalText(s.sleep.ended, s.sleep.minutes)}${open}${people(s.sleep.byPerson)}`,
    );
  }

  if (s.medicines.length) {
    lines.push(
      `투약 ${s.medicines.length}번: ` +
        s.medicines
          .map((m) => `${koreaClock.format(new Date(m.at))} ${m.label} (${m.by})`)
          .join(", "),
    );
  }

  if (s.activity) {
    const types = s.activity.byType.map((t) => `${ACTIVITY_TYPE_LABEL[t.type]} ${t.count}`).join(", ");
    // 모두 시간을 적었으면 "총 40분", 일부만 적었으면 "· 시간 적은 1번 총 10분"
    const total = !s.activity.withMinutes
      ? ""
      : s.activity.withMinutes === s.activity.count
        ? ` 총 ${durationText(s.activity.minutes)}`
        : ` · 시간 적은 ${s.activity.withMinutes}번 총 ${durationText(s.activity.minutes)}`;
    lines.push(`활동 ${s.activity.count}번 (${types})${total}${people(s.activity.byPerson)}`);
  }

  if (s.notes) lines.push(`노트 ${s.notes}개`);
  if (s.memos) lines.push(`메모 ${s.memos}개`);

  return lines;
}
