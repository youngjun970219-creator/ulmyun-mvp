import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { Card, Loading, Page, buttonClass } from "@/components/ui";

// 가운데 + (S15, Q47): 이 기기에서 지금 고른 아이의 기록 화면으로 바로 보낸다. S41a에서 기록하기 시트로 바꾼다
export default function RecordPage() {
  return (
    <Page withTabs>
      <Suspense fallback={<Loading />}>
        <GoToChild />
      </Suspense>
    </Page>
  );
}

async function GoToChild() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [{ data: children }, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select("id")
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
    cookies(),
  ]);
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child = children?.find((c) => c.id === savedId) ?? children?.[0];
  if (child) redirect(`/record/${child.id}?from=tab`);

  return (
    <Card className="mt-10 items-center gap-4 py-10 text-center">
      <h1 className="text-2xl font-bold tracking-tight break-keep">아이를 먼저 추가해 주세요</h1>
      <p className="text-base leading-relaxed text-muted break-keep">
        아이를 추가하면 먹인 것을 여기서 바로 남길 수 있어요.
      </p>
      <Link href="/children/new" className={`${buttonClass.primary} mt-2`}>
        아이 추가
      </Link>
    </Card>
  );
}
