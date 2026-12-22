import { Suspense } from "react";
import { Card, Loading, Page, PageTitle } from "@/components/ui";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { ChildForm } from "../../child-form";
import { PhotoField } from "../../photo-picker";
import { childPhotoUrl } from "@/lib/child-photo";
import { childOrderName } from "@/lib/child-order";
import { returnPathFor } from "@/lib/return-to";
import { ChildOrder, DeleteChild } from "./order-and-delete";

export default function EditChildPage(props: PageProps<"/children/[id]/edit">) {
  return (
    <Page>
      <PageTitle>아이 정보 고치기</PageTitle>
      <Suspense fallback={<Loading />}>
        <EditChildContent params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </Page>
  );
}

async function EditChildContent({
  params,
  searchParams,
}: {
  params: PageProps<"/children/[id]/edit">["params"];
  searchParams: PageProps<"/children/[id]/edit">["searchParams"];
}) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  // 연 곳으로 돌아간다: 설정에서 열면 설정, 그 밖(아이 선택 시트·첫 화면)은 첫 화면 (S38)
  const returnTo = returnPathFor(from);
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  // 행 단위 보안 때문에 다른 집 아이는 읽히지 않는다 → 없는 화면으로 처리
  const supabase = await createClient();
  const [{ data: child }, { data: siblings }] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname, birth_date, sex, allergy_status, allergies, allergy_other, eats, photo_path")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),
    // 이 아이가 몇째인지 (S59)
    supabase
      .from("children")
      .select("id")
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at")
      .returns<{ id: string }[]>(),
  ]);
  if (!child) notFound();
  const order = (siblings ?? []).findIndex((c) => c.id === child.id);
  const orderName = childOrderName(order, siblings?.length ?? 0);

  return (
    <>
      <Card>
        <PhotoField childId={child.id} photoUrl={childPhotoUrl(child)} />
      </Card>
      <Card>
        <ChildForm
          child={child}
          showAllergy={member.health_consent}
          maxDate={todayInKorea()}
          returnTo={returnTo}
        />
      </Card>
      {orderName && (
        <ChildOrder
          childId={child.id}
          orderName={orderName}
          isFirst={order === 0}
          isLast={order === (siblings?.length ?? 0) - 1}
        />
      )}
      <DeleteChild childId={child.id} nickname={child.nickname} returnTo={returnTo} />
    </>
  );
}
