import { createClient } from "@/lib/supabase/server";
import { todayInKorea } from "@/lib/korea-date";
import { MILK_KINDS } from "@/lib/milk-kinds";

// 아이 카드 상태 4칸·배지에 쓰는 읽기 (S40에서 먼저 만들고 S14가 그대로 쓴다)
// 기록 표(records)는 S14에서 만들었다. 읽지 못하면 failed로 알린다: "기록 없음"과 다르다 (S71)
// 기록에 있는 사실만 담는다: "깨어 있음"처럼 기록에 없는 상태는 만들지 않는다 (C10)

export const FEED_KINDS = [
  "breast",
  "formula",
  "puree",
  "meal",
  "snack",
] as const;
type FeedKind = (typeof FEED_KINDS)[number];

export type FeedStatus = {
  kind: FeedKind;
  startedAt: string;
  endedAt: string | null; // 모유·분유가 진행 중이면 비어 있다
  ml: number | null;
  menu: string | null;
  /** 모유: 쪽을 바꾼 순서 (S16, detail.sides) */
  sides: ("left" | "right")[];
  /** 모유 [다 먹었어요] · 양쪽 (S41b, detail.both) */
  both: boolean;
  /** 남긴 사람 이름 (S14) */
  by: string | null;
  todayCount: number;
  todayMl: number;
};

export type ChildStatus = {
  feed: FeedStatus | null;
  /** 마지막 모유 · 분유 (S71): 그 뒤에 간식을 남겨도 수유 시각이 가려지지 않게 */
  milk: FeedStatus | null;
  /** 기저귀 (S20): 남긴 사람 이름도 */
  diaper: { at: string; type: "pee" | "poo" | "both" | null; by: string | null } | null;
  sleep: {
    startedAt: string;
    endedAt: string | null;
    todayMinutes: number;
    /** 재운 사람 (S22) */
    by: string | null;
  } | null;
  medicine: { at: string; name: string | null; isToday: boolean } | null;
};

export const EMPTY_STATUS: ChildStatus = {
  feed: null,
  milk: null,
  diaper: null,
  sleep: null,
  medicine: null,
};

type RecordRow = {
  child_id: string;
  kind: string;
  started_at: string;
  ended_at: string | null;
  menu: string | null;
  detail: Record<string, unknown> | null;
  created_by: string;
};

const COLUMNS =
  "child_id, kind, started_at, ended_at, menu, detail, created_by";

// detail.sides [{side, at}] → ["left", "right"] (S16)
export function readSides(value: unknown): ("left" | "right")[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (v && typeof v === "object" ? (v as { side?: unknown }).side : null))
    .filter((s): s is "left" | "right" => s === "left" || s === "right");
}

// 한국 시간 오늘 0시
function startOfTodayInKorea() {
  return new Date(`${todayInKorea()}T00:00:00+09:00`);
}

// now: 읽은 시각(밀리초). 화면은 이 시각부터 지난 시간을 센다
export async function getChildrenStatus(
  householdId: string,
  childIds: string[],
): Promise<{ statuses: Record<string, ChildStatus>; now: number; failed: boolean }> {
  const now = Date.now();
  const result: Record<string, ChildStatus> = Object.fromEntries(
    childIds.map((id) => [id, { ...EMPTY_STATUS }]),
  );
  if (childIds.length === 0) return { statuses: result, now, failed: false };

  const supabase = await createClient();
  const base = () =>
    supabase
      .from("records")
      .select(COLUMNS)
      .eq("household_id", householdId)
      .is("deleted_at", null);

  // 아이마다 종류별 마지막 기록 하나씩 + 오늘 기록(합계용) 한 번
  const groups: [keyof ChildStatus, readonly string[]][] = [
    ["feed", FEED_KINDS],
    ["milk", MILK_KINDS],
    ["diaper", ["diaper"]],
    ["sleep", ["sleep"]],
    ["medicine", ["medicine"]],
  ];
  const todayStart = startOfTodayInKorea();

  const [lastRows, todayRows, { data: members }] = await Promise.all([
    Promise.all(
      childIds.flatMap((childId) =>
        groups.map(async ([group, kinds]) => {
          const { data, error } = await base()
            .eq("child_id", childId)
            .in("kind", kinds as string[])
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle<RecordRow>();
          return { childId, group, row: error ? null : data, error };
        }),
      ),
    ),
    base()
      .in("child_id", childIds)
      .in("kind", [...FEED_KINDS, "sleep", "medicine"])
      .gte("started_at", todayStart.toISOString())
      .returns<RecordRow[]>(),
    supabase
      .from("members")
      .select("user_id, display_name")
      .eq("household_id", householdId)
      .returns<{ user_id: string; display_name: string }[]>(),
  ]);
  const nameOf = new Map(
    (members ?? []).map((m) => [m.user_id, m.display_name]),
  );

  // 하나라도 읽지 못하면 화면이 "불러오지 못했어요"를 보여 준다 (S71)
  if (lastRows.some((r) => r.error) || todayRows.error)
    return { statuses: result, now, failed: true };

  const today = todayRows.data ?? [];

  for (const { childId, group, row } of lastRows) {
    if (!row) continue;
    const status = result[childId];
    const mine = today.filter((r) => r.child_id === childId);
    const detail = row.detail ?? {};

    if (group === "feed" || group === "milk") {
      const feeds = mine.filter((r) =>
        (FEED_KINDS as readonly string[]).includes(r.kind),
      );
      status[group] = {
        kind: row.kind as FeedKind,
        startedAt: row.started_at,
        endedAt: row.ended_at,
        ml: typeof detail.ml === "number" ? detail.ml : null,
        menu: row.menu,
        sides: readSides(detail.sides),
        both: detail.both === true,
        by: nameOf.get(row.created_by) ?? null,
        todayCount: feeds.length,
        todayMl: feeds.reduce(
          (sum, r) =>
            sum +
            (typeof r.detail?.ml === "number" ? (r.detail.ml as number) : 0),
          0,
        ),
      };
    } else if (group === "diaper") {
      const type = detail.type;
      status.diaper = {
        at: row.started_at,
        type: type === "pee" || type === "poo" || type === "both" ? type : null,
        by: nameOf.get(row.created_by) ?? null,
      };
    } else if (group === "sleep") {
      // 오늘 잔 시간: 오늘 0시 이후 부분만 더한다. 진행 중이면 지금까지
      const todayMinutes = mine
        .filter((r) => r.kind === "sleep")
        .reduce((sum, r) => {
          const start = Math.max(
            new Date(r.started_at).getTime(),
            todayStart.getTime(),
          );
          const end = r.ended_at ? new Date(r.ended_at).getTime() : now;
          return sum + Math.max(0, Math.floor((end - start) / 60000));
        }, 0);
      status.sleep = {
        startedAt: row.started_at,
        endedAt: row.ended_at,
        todayMinutes,
        by: nameOf.get(row.created_by) ?? null,
      };
    } else if (group === "medicine") {
      status.medicine = {
        at: row.started_at,
        name: typeof detail.name === "string" ? detail.name : null,
        isToday: new Date(row.started_at) >= todayStart,
      };
    }
  }

  return { statuses: result, now, failed: false };
}
