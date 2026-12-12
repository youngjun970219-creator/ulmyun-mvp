import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { Card, Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { FoodForm } from "./food-form";

// 만든 이유식 남기기 (S12, Q7): 이름 · 개수(1개 = 한 번 먹일 분량) · 만든 날짜(기본 오늘)
export default function NewFoodPage() {
  return (
    <Page>
      <TextLink href="/foods" className="-ml-2 self-start no-underline">
        ← 준비된 이유식
      </TextLink>
      <PageTitle sub="저장하면 같은 집 사람에게 알림이 가요.">
        만든 이유식 남기기
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <NewFoodContent />
      </Suspense>
    </Page>
  );
}

async function NewFoodContent() {
  await connection();
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  return (
    <Card>
      <FoodForm today={todayInKorea()} />
    </Card>
  );
}
