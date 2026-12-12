import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { quantityText } from "@/lib/ingredients";
import { Card, Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { IngredientForm } from "./ingredient-form";
import { QuantityButtons } from "./quantity-buttons";

// 냉장고 (S9): 장 본 재료를 남기고 두 사람이 같이 본다.
// 지금 입구는 홈의 "냉장고 ›" 한 줄(S43 전까지 임시), 나중에 이유식 화면의 "냉장고" 탭(S46a)으로 옮긴다
export default function IngredientsPage() {
  return (
    <Page>
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <PageTitle sub="장 본 재료를 남겨 두면 같은 집 사람이 함께 봐요.">
        냉장고
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <IngredientsContent />
      </Suspense>
    </Page>
  );
}

type IngredientRow = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  added_on: string;
};

// "12월 13일"
function addedText(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일`;
}

async function IngredientsContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { data } = await supabase
    .from("ingredients")
    .select("id, name, quantity, unit, added_on")
    .eq("household_id", member.household_id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .returns<IngredientRow[]>();
  const rows = data ?? [];

  // 자주 쓰는 재료 버튼: 한 번 넣은 이름(최근 것 먼저, 같은 이름은 하나만)
  const frequent: { name: string; unit: string }[] = [];
  for (const row of rows) {
    if (frequent.length >= 12) break;
    if (!frequent.some((f) => f.name === row.name))
      frequent.push({ name: row.name, unit: row.unit });
  }

  // 목록은 남은 것 먼저, 그다음 0인 것
  const list = [...rows].sort(
    (a, b) => Number(b.quantity > 0) - Number(a.quantity > 0),
  );

  return (
    <>
      <Card title="재료 넣기">
        <IngredientForm frequent={frequent} />
      </Card>

      <Card title={`냉장고 재료${rows.length ? ` ${rows.length}가지` : ""}`}>
        {list.length === 0 ? (
          <p className="py-6 text-center text-muted">아직 재료가 없어요</p>
        ) : (
          <ul className="-mx-1 flex flex-col">
            {list.map((row) => {
              const empty = Number(row.quantity) <= 0;
              return (
                <li
                  key={row.id}
                  className="flex items-center gap-3 border-t border-line px-1 py-3 first:border-t-0"
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={`truncate text-lg font-bold ${empty ? "text-faint" : ""}`}
                    >
                      {row.name}
                    </span>
                    <span className="text-sm text-muted">
                      {addedText(row.added_on)} 넣음
                    </span>
                  </div>
                  <QuantityButtons
                    id={row.id}
                    name={row.name}
                    quantity={quantityText(row.quantity)}
                    unit={row.unit}
                    empty={empty}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
