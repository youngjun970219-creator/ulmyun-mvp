import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { callingName } from "@/lib/names";
import { Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { FeedForm } from "./feed-form";

// 이유식·밥·간식 기록 (S15, Q47): 입구는 가운데 + · 홈 "수유" 버튼(지금 고른 아이).
// 이 슬라이스는 먹이기 묶음만 둔다. 다른 종류는 각 슬라이스에서 기록 시트(S41a) 안 칸으로 더한다
export default function RecordChildPage({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  return (
    <Page withTabs>
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <Suspense fallback={<Loading />}>
        <RecordChildContent params={params} searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function RecordChildContent({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ childId }, { from }] = await Promise.all([params, searchParams]);
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  // 같은 집 아이만 찾을 수 있다(RLS)
  const supabase = await createClient();
  const [{ data: child }, { data: foods }] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname")
      .eq("id", childId)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("prepared_foods")
      .select("id, name, count")
      .is("deleted_at", null)
      .gt("count", 0)
      .order("made_on", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  if (!child) notFound();

  return (
    <>
      <PageTitle sub="먹인 직후 남기면 같은 집 사람에게 알림이 가요.">
        {callingName(child.nickname)} 먹인 것 남기기
      </PageTitle>
      <FeedForm
        childId={child.id}
        foods={foods ?? []}
        from={from === "home" ? "home" : "tab"}
      />
    </>
  );
}
