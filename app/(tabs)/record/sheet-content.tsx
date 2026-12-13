import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { RecordSheet } from "./record-sheet";

// 기록하기 시트에 넣을 것 (S41a): 우리 집 아이들, 지금 고른 아이, 남은 이유식.
// 같은 집 것만 읽힌다(RLS). 홈 버튼에서 열면 ?child=로 그 아이가 골라져 있다
export async function RecordSheetContent({
  searchParams,
  mode,
}: {
  searchParams: Promise<{ child?: string }>;
  mode: "modal" | "page";
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [{ child: wanted }, cookieStore, { data: kids }, { data: foods }] = await Promise.all([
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
  ]);

  const list = kids ?? [];
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child =
    list.find((k) => k.id === wanted) ?? list.find((k) => k.id === savedId) ?? list[0] ?? null;

  return (
    <RecordSheet kids={list} initialChildId={child?.id ?? null} foods={foods ?? []} mode={mode} />
  );
}
