import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { readSides } from "@/lib/child-status";
import { RecordSheet, type SheetEdit, type SheetSleep, type SheetTimer } from "./record-sheet";

// 서버가 시트를 그린 시각. 진행 중 "N분째"를 이 시각부터 센다(화면에서 1분마다 다시 센다)
function readNow() {
  return Date.now();
}

// 기록하기 시트에 넣을 것 (S41a): 우리 집 아이들, 지금 고른 아이, 남은 이유식,
// 진행 중인 수유(S16: 누가 시작했는지, 내가 시작했는지, 지금 쪽).
// 같은 집 것만 읽힌다(RLS). 홈 버튼에서 열면 ?child=로 그 아이가 골라져 있다
export async function RecordSheetContent({
  searchParams,
  mode,
}: {
  // edit: 고칠 기록 번호 (S42 [그 기록 고치기])
  // kind: 처음 열 종류 칸 (S20 홈 [기저귀] → diaper)
  searchParams: Promise<{ child?: string; edit?: string; kind?: string }>;
  mode: "modal" | "page";
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [
    { child: wanted, edit: editId, kind: wantedKind },
    cookieStore,
    { data: kids },
    { data: foods },
    { data: running },
    { data: members },
    { data: lastFormulas },
    { data: sleeping },
  ] = await Promise.all([
    searchParams,
    cookies(),
    supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
    supabase
      .from("prepared_foods")
      .select("id, name, count")
      .is("deleted_at", null)
      .gt("count", 0)
      .order("made_on", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("records")
      .select("id, child_id, kind, started_at, detail, created_by")
      .in("kind", ["breast", "formula"])
      .is("ended_at", null)
      .is("deleted_at", null)
      .returns<
        {
          id: string;
          child_id: string;
          kind: string;
          started_at: string;
          detail: Record<string, unknown> | null;
          created_by: string;
        }[]
      >(),
    supabase
      .from("members")
      .select("user_id, display_name")
      .eq("household_id", member.household_id)
      .returns<{ user_id: string; display_name: string }[]>(),
    // 지난 분유 ml (S17): 아이마다 가장 최근에 끝낸 분유의 ml가 [끝]의 기본값
    supabase
      .from("records")
      .select("child_id, detail")
      .eq("kind", "formula")
      .not("ended_at", "is", null)
      .is("deleted_at", null)
      .order("ended_at", { ascending: false })
      .limit(50)
      .returns<{ child_id: string; detail: Record<string, unknown> | null }[]>(),
    // 진행 중인 잠 (S22): 누가 재웠는지. [깼어요]는 누구나
    supabase
      .from("records")
      .select("id, child_id, started_at, created_by")
      .eq("kind", "sleep")
      .is("ended_at", null)
      .is("deleted_at", null)
      .returns<{ id: string; child_id: string; started_at: string; created_by: string }[]>(),
  ]);
  const lastMl = new Map<string, number>();
  for (const r of lastFormulas ?? []) {
    const ml = r.detail?.ml;
    if (typeof ml === "number" && !lastMl.has(r.child_id)) lastMl.set(r.child_id, ml);
  }
  const nameOf = new Map((members ?? []).map((m) => [m.user_id, m.display_name]));
  const timers: Record<string, SheetTimer> = Object.fromEntries(
    (running ?? []).map((r) => [
      r.child_id,
      {
        id: r.id,
        kind: r.kind,
        startedAt: r.started_at,
        sides: readSides(r.detail?.sides),
        mine: r.created_by === user.id,
        by: nameOf.get(r.created_by) ?? null,
        lastMl: lastMl.get(r.child_id) ?? null,
      },
    ]),
  );

  const sleeps: Record<string, SheetSleep> = Object.fromEntries(
    (sleeping ?? []).map((r) => [
      r.child_id,
      {
        id: r.id,
        startedAt: r.started_at,
        mine: r.created_by === user.id,
        by: nameOf.get(r.created_by) ?? null,
      },
    ]),
  );

  // 고치기 모드 (S42): 먹이기 기록 하나. 같은 집 것만 읽힌다(RLS)
  let editing: SheetEdit | null = null;
  if (editId) {
    const { data: rec } = await supabase
      .from("records")
      .select("id, child_id, kind, started_at, ended_at, menu, memo, detail, prepared_food_id, created_by")
      .eq("id", editId)
      .is("deleted_at", null)
      .in("kind", ["puree", "meal", "snack", "breast", "formula"])
      .maybeSingle<{
        id: string;
        child_id: string;
        kind: SheetEdit["kind"];
        started_at: string;
        ended_at: string | null;
        menu: string | null;
        memo: string | null;
        detail: Record<string, unknown> | null;
        prepared_food_id: string | null;
        created_by: string;
      }>();
    if (rec) {
      editing = {
        id: rec.id,
        childId: rec.child_id,
        kind: rec.kind,
        startedAt: rec.started_at,
        endedAt: rec.ended_at,
        menu: rec.menu,
        memo: rec.memo,
        ml: typeof rec.detail?.ml === "number" ? rec.detail.ml : null,
        sides: readSides(rec.detail?.sides),
        withFood: rec.prepared_food_id !== null,
        by: rec.created_by === user.id ? null : (nameOf.get(rec.created_by) ?? null),
        mine: rec.created_by === user.id,
      };
    }
  }

  const list = kids ?? [];
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child =
    list.find((k) => k.id === editing?.childId) ??
    list.find((k) => k.id === wanted) ??
    list.find((k) => k.id === savedId) ??
    list[0] ??
    null;

  return (
    <RecordSheet
      kids={list}
      initialChildId={child?.id ?? null}
      foods={foods ?? []}
      timers={timers}
      sleeps={sleeps}
      editing={editing}
      editMissing={Boolean(editId) && !editing}
      serverNow={readNow()}
      mode={mode}
      // 건강 정보에 동의한 사람에게만 기저귀 칸이 보인다 (S20, Q14)
      healthConsent={member.health_consent}
      initialKind={
        wantedKind === "sleep"
          ? "sleep"
          : wantedKind === "diaper" && member.health_consent
            ? "diaper"
            : "feed"
      }
    />
  );
}
