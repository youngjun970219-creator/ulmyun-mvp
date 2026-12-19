import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { expiryText, quantityText, type Storage } from "@/lib/ingredients";
import { Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";
import Link from "next/link";
import { AddedRow } from "./added-row";

// 담았어요 (S9c, docs/19 D): 방금 담은 재료의 위치 · 기한을 고른다. 고르지 않아도 된다.
// 기한은 사람이 적은 날짜만. 앱이 기한 값을 정하거나 추천하지 않는다 (Q7 12/15)
export default function AddedPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/ingredients/add" className="-ml-2 self-start no-underline">
        ← 더 담기
      </TextLink>
      <Suspense fallback={<Loading />}>
        <AddedContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

type Row = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  storage: Storage;
  expires_on: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function AddedContent({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const { ids } = await searchParams;
  const wanted = [...new Set((ids ?? "").split(","))].filter((id) => UUID.test(id)).slice(0, 30);

  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  if (wanted.length === 0) redirect("/ingredients");

  // 같은 집 재료만 (RLS). 그사이 지운 재료는 빠진다
  const supabase = await createClient();
  const { data } = await supabase
    .from("ingredients")
    .select("id, name, quantity, unit, storage, expires_on")
    .eq("household_id", member.household_id)
    .in("id", wanted)
    .is("deleted_at", null)
    .returns<Row[]>();
  const order = new Map(wanted.map((id, i) => [id, i]));
  const rows = (data ?? []).sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const today = todayInKorea();

  return (
    <>
      <PageTitle sub="소비기한을 알면 적어 주세요. 몰라도 괜찮아요.">
        재료 {rows.length}개를 담았어요
      </PageTitle>

      <ul className="flex flex-col rounded-card bg-card px-4">
        {rows.map((row) => (
          <AddedRow
            key={row.id}
            id={row.id}
            name={row.name}
            amount={`${quantityText(row.quantity)}${row.unit}`}
            storage={row.storage}
            expiresOn={row.expires_on}
            expiryLabel={row.expires_on ? expiryText(row.expires_on, today) : null}
          />
        ))}
      </ul>

      <Link href="/ingredients" className={buttonClass.primary}>
        냉장고 보기
      </Link>
    </>
  );
}
