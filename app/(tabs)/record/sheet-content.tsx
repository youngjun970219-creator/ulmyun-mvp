import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { mustRead } from "@/lib/must-read";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { readSides } from "@/lib/child-status";
import {
  RecordSheet,
  type SheetEdit,
  type SheetMedicine,
  type SheetSleep,
  type SheetTimer,
} from "./record-sheet";
import { MEDICINE_UNIT_LABEL, type MedicineUnit } from "./feed";

// 약 버튼은 최근에 쓴 약부터 8개까지 [가정]
const MEDICINE_BUTTONS_MAX = 8;

// 서버가 시트를 그린 시각. 진행 중 "N분째"를 이 시각부터 센다(화면에서 1분마다 다시 센다)
function readNow() {
  return Date.now();
}

type MedicineRow = { child_id: string; detail: Record<string, unknown> | null };

// 기록하기 시트에 넣을 것 (S41a): 우리 집 아이들, 지금 고른 아이, 남은 이유식,
// 진행 중인 수유(S16: 누가 시작했는지, 내가 시작했는지, 지금 쪽).
// 같은 집 것만 읽힌다(RLS). 홈 버튼에서 열면 ?child=로 그 아이가 골라져 있다
export async function RecordSheetContent({
  searchParams,
  mode,
}: {
  // edit: 고칠 기록 번호 (S42 [그 기록 고치기])
  // kind: 처음 열 종류 칸 (S20 홈 [기저귀] → diaper, S23 홈 약 칸 → medicine)
  // back: 고친 뒤 돌아갈 곳 (S26, "today"만)
  searchParams: Promise<{ child?: string; edit?: string; kind?: string; back?: string }>;
  mode: "modal" | "page";
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [
    { child: wanted, edit: editId, kind: wantedKind, back },
    cookieStore,
    kidsRead,
    foodsRead,
    runningRead,
    { data: members },
    { data: lastFormulas },
    sleepingRead,
    medicinesRead,
  ] = await Promise.all([
    searchParams,
    cookies(),
    supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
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
    // 약 버튼 (S23): 이 집 투약 기록에서 약 이름마다 가장 최근의 양 · 단위. 동의한 사람만 칸이 보인다
    member.health_consent
      ? supabase
          .from("records")
          .select("child_id, detail")
          .eq("kind", "medicine")
          .is("deleted_at", null)
          .order("started_at", { ascending: false })
          .limit(200)
          .returns<MedicineRow[]>()
      : Promise.resolve({ data: [] as MedicineRow[], error: null }),
  ]);
  // 진행 중인 수유 · 잠을 못 읽었는데 "없음"으로 보이면 또 시작하게 된다 (S71)
  mustRead(kidsRead, foodsRead, runningRead, sleepingRead, medicinesRead);
  const kids = kidsRead.data;
  const foods = foodsRead.data;
  const running = runningRead.data;
  const sleeping = sleepingRead.data;
  const medicineRows = medicinesRead.data;
  const medicines: SheetMedicine[] = [];
  // 지운 아이의 기록에서는 약 이름을 가져오지 않는다 (S59)
  const kidIds = new Set((kids ?? []).map((k) => k.id));
  for (const r of medicineRows ?? []) {
    if (!kidIds.has(r.child_id)) continue;
    const name = r.detail?.name;
    const amount = r.detail?.amount;
    const unit = r.detail?.unit;
    if (typeof name !== "string" || typeof amount !== "number" || typeof unit !== "string") continue;
    if (!(unit in MEDICINE_UNIT_LABEL) || medicines.some((m) => m.name === name)) continue;
    medicines.push({ name, amount, unit: unit as MedicineUnit });
    if (medicines.length >= MEDICINE_BUTTONS_MAX) break;
  }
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
    const recRead = await supabase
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
    mustRead(recRead);
    const rec = recRead.data;
    // 지운 아이의 기록은 옛 주소로도 열리지 않는다 (S59)
    if (rec && kidIds.has(rec.child_id)) {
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
        foodId: rec.prepared_food_id,
        backToday: back === "today",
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
      // 시트는 열 때마다 같은 화면 조각을 다시 써서, 앞서 고른 아이 · 종류가 남는다(S23에서 찾음).
      // 주소의 아이 · 종류 · 고칠 기록이 바뀌면 새로 그린다. 같은 주소에서 다시 불러올 때(S22 [끝] 뒤)는 그대로 둔다
      key={`${child?.id ?? ""}|${wantedKind ?? ""}|${editId ?? ""}`}
      kids={list}
      initialChildId={child?.id ?? null}
      foods={foods ?? []}
      timers={timers}
      sleeps={sleeps}
      medicines={medicines}
      editing={editing}
      editMissing={Boolean(editId) && !editing}
      serverNow={readNow()}
      mode={mode}
      // 건강 정보에 동의한 사람에게만 기저귀 · 약 · 체온 · 성장 칸이 보인다 (S20 · S23 · S30d · S24, Q14)
      healthConsent={member.health_consent}
      initialKind={
        wantedKind === "sleep" || wantedKind === "activity" || wantedKind === "note"
          ? wantedKind
          : (wantedKind === "diaper" ||
                wantedKind === "medicine" ||
                wantedKind === "temperature" ||
                wantedKind === "growth") &&
              member.health_consent
            ? wantedKind
            : "feed"
      }
    />
  );
}
