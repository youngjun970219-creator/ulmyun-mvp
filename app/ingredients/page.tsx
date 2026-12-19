import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import {
  STORAGES,
  STORAGE_LABEL,
  addedAgoText,
  expiryText,
  isStorage,
  quantityText,
  type Storage,
} from "@/lib/ingredients";
import { Card, Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { IngredientForm } from "./ingredient-form";
import { IngredientRow } from "./ingredient-row";

// 냉장고 (S9 → S9a): 장 본 재료를 냉장 · 냉동 · 실온으로 나눠 두 사람이 같이 본다.
// 기한은 사람이 적은 날짜만 사실로 보여 준다. 앱이 기한을 정하거나 경고 색을 쓰지 않는다 (Q7 12/15, docs/19)
export default function IngredientsPage({
  searchParams,
}: {
  searchParams: Promise<{ place?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <PageTitle sub="장 본 재료를 남겨 두면 같은 집 사람이 함께 봐요.">
        냉장고
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <IngredientsContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

type IngredientRowData = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  added_on: string;
  storage: Storage;
  expires_on: string | null;
};

async function IngredientsContent({
  searchParams,
}: {
  searchParams: Promise<{ place?: string }>;
}) {
  const { place } = await searchParams;
  const current: Storage = isStorage(place) ? place : "fridge";

  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { data } = await supabase
    .from("ingredients")
    .select("id, name, quantity, unit, added_on, storage, expires_on")
    .eq("household_id", member.household_id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false })
    .returns<IngredientRowData[]>();
  const rows = data ?? [];
  const today = todayInKorea();

  // 자주 쓰는 재료 버튼: 한 번 넣은 이름(최근 것 먼저, 같은 이름은 하나만)
  const frequent: { name: string; unit: string }[] = [];
  for (const row of rows) {
    if (frequent.length >= 12) break;
    if (!frequent.some((f) => f.name === row.name))
      frequent.push({ name: row.name, unit: row.unit });
  }

  const counts = Object.fromEntries(
    STORAGES.map((s) => [s, rows.filter((r) => r.storage === s).length]),
  ) as Record<Storage, number>;

  // 정렬: 남은 것 먼저 → 적은 기한이 가까운 순 → 기한 없음(넣은 날 최신 순) [제안, docs/19 E]
  const list = rows
    .filter((r) => r.storage === current)
    .sort((a, b) => {
      const left = Number(b.quantity > 0) - Number(a.quantity > 0);
      if (left) return left;
      if (a.expires_on && b.expires_on) return a.expires_on.localeCompare(b.expires_on);
      if (a.expires_on) return -1;
      if (b.expires_on) return 1;
      return b.added_on.localeCompare(a.added_on);
    });

  return (
    <>
      <nav aria-label="보관 위치" className="flex gap-2">
        {STORAGES.map((s) => (
          <Link
            key={s}
            href={s === "fridge" ? "/ingredients" : `/ingredients?place=${s}`}
            replace
            scroll={false}
            aria-current={s === current ? "page" : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center gap-1 rounded-full border text-base font-semibold ${
              s === current
                ? "border-coral bg-coral-soft text-coral-dark"
                : "border-line bg-card text-ink"
            }`}
          >
            {STORAGE_LABEL[s]} <span className="tabular-nums">{counts[s]}</span>
          </Link>
        ))}
      </nav>

      <Card title={`${STORAGE_LABEL[current]} 재료`}>
        {list.length === 0 ? (
          <p className="py-6 text-center text-muted">
            {rows.length === 0 ? "아직 재료가 없어요" : `${STORAGE_LABEL[current]}에 둔 재료가 없어요`}
          </p>
        ) : (
          <ul className="-mx-1 flex flex-col">
            {list.map((row) => (
              <IngredientRow
                key={row.id}
                id={row.id}
                name={row.name}
                quantity={quantityText(row.quantity)}
                unit={row.unit}
                empty={Number(row.quantity) <= 0}
                storage={row.storage}
                expiresOn={row.expires_on}
                addedText={addedAgoText(row.added_on, today)}
                expiryLabel={expiryText(row.expires_on, today)}
              />
            ))}
          </ul>
        )}
      </Card>

      <div id="add-ingredient" className="scroll-mt-4">
        <Card title="재료 넣기">
          <IngredientForm frequent={frequent} />
        </Card>
      </div>

      {/* 떠 있는 [+ 재료 담기]. S9b 담기 화면이 생기기 전까지는 아래 "재료 넣기" 칸으로 간다 [가정] */}
      <a
        href="#add-ingredient"
        className="fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-10 flex min-h-13 items-center gap-1 rounded-full bg-coral px-5 text-base font-bold text-on-action shadow-lg"
      >
        <Plus aria-hidden size={20} /> 재료 담기
      </a>
    </>
  );
}
