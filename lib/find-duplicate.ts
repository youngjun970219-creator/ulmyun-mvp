import "server-only";
import { createClient } from "@/lib/supabase/server";
import { withObject, withSubject } from "@/lib/names";
import type { FeedKind } from "@/app/(tabs)/record/feed";

// 같은 기록 알림 (S42, 홈 [먹였어요]는 S71): 같은 아이 · 같은 종류 · 시각 앞뒤 2분 · 숨기지 않은 기록
const DUP_KIND_WORD: Record<FeedKind, string> = {
  puree: "이유식",
  meal: "밥",
  snack: "간식",
  breast: "모유 수유",
  formula: "분유",
};

export type DuplicateRecord = {
  status: "duplicate";
  message: string;
  recordId: string;
  kind: FeedKind;
};

// "1분 전에 엄마가 분유 140ml를 남겼어요" (S42, 11 4-1). 사실만 쓴다
// othersOnly: 다른 사람이 남긴 것만 찾는다 (S71 홈 [먹였어요]: 혼자 두 가지를 이어 누를 때는 묻지 않는다)
export async function findDuplicate(
  childId: string,
  kind: FeedKind,
  at: Date,
  userId: string,
  { othersOnly = false }: { othersOnly?: boolean } = {},
): Promise<DuplicateRecord | null> {
  const supabase = await createClient();
  let query = supabase
    .from("records")
    .select("id, household_id, started_at, menu, detail, created_by")
    .eq("child_id", childId)
    .eq("kind", kind)
    .is("deleted_at", null)
    .gte("started_at", new Date(at.getTime() - 120_000).toISOString())
    .lte("started_at", new Date(at.getTime() + 120_000).toISOString());
  if (othersOnly) query = query.neq("created_by", userId);
  const { data } = await query
    .order("started_at", { ascending: false })
    .limit(1)
    .returns<
      {
        id: string;
        household_id: string;
        started_at: string;
        menu: string | null;
        detail: Record<string, unknown> | null;
        created_by: string;
      }[]
    >();
  const found = data?.[0];
  if (!found) return null;

  const { data: who } = await supabase
    .from("members")
    .select("display_name")
    .eq("household_id", found.household_id)
    .eq("user_id", found.created_by)
    .maybeSingle();
  const minutes = Math.floor((Date.now() - new Date(found.started_at).getTime()) / 60_000);
  const ago = minutes < 1 ? "방금" : `${minutes}분 전에`;
  const subject =
    found.created_by === userId ? "내가" : withSubject(who?.display_name ?? "다른 사람");
  const ml = typeof found.detail?.ml === "number" ? found.detail.ml : null;
  const what =
    kind === "formula" && ml ? `분유 ${ml}ml를` : withObject(found.menu ?? DUP_KIND_WORD[kind]);
  return {
    status: "duplicate",
    message: `${ago} ${subject} ${what} 남겼어요`,
    recordId: found.id,
    kind,
  };
}
