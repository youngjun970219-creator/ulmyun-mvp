import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { AddPicker, type Candidate } from "./add-picker";

// 재료 담기 (S9b, docs/19 A): 검색 · 자주 넣은 재료 · 그대로 담기.
// 후보는 우리 집이 넣은 재료 이름만 쓴다. 레시피 DB가 들어오면 그 재료 이름을 더한다 (Q37 12/15).
// 다른 집 기록으로 순위를 만들지 않는다. 사진으로 담기 카드는 S10a 전까지 숨긴다
export default function AddIngredientPage() {
  return (
    <Page>
      <TextLink href="/ingredients" className="-ml-2 self-start no-underline">
        ← 냉장고
      </TextLink>
      <PageTitle sub="찾거나 자주 넣은 재료를 눌러 담아요.">
        어떤 재료를 담을까요?
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <AddContent />
      </Suspense>
    </Page>
  );
}

type Row = {
  name: string;
  unit: string;
  add_count: number;
  updated_at: string;
};

async function AddContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  // 지운 재료도 넣은 적이 있으므로 후보에 넣는다
  const supabase = await createClient();
  const { data } = await supabase
    .from("ingredients")
    .select("name, unit, add_count, updated_at")
    .eq("household_id", member.household_id)
    .order("updated_at", { ascending: false })
    .returns<Row[]>();

  // 이름마다 하나: 넣은 횟수는 더하고, 단위는 가장 최근에 쓴 것
  const byName = new Map<string, Candidate & { last: string }>();
  for (const row of data ?? []) {
    const found = byName.get(row.name);
    if (found) found.count += row.add_count;
    else
      byName.set(row.name, {
        name: row.name,
        unit: row.unit,
        count: row.add_count,
        last: row.updated_at,
      });
  }
  const all = [...byName.values()];
  const candidates: Candidate[] = all
    .map(({ name, unit, count }) => ({ name, unit, count }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  // 자주 넣은 재료: 넣은 횟수 순, 같으면 최근 것 먼저, 최대 10개 (순위 숫자 없음)
  const frequent: Candidate[] = [...all]
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, 10)
    .map(({ name, unit, count }) => ({ name, unit, count }));

  return <AddPicker candidates={candidates} frequent={frequent} />;
}
