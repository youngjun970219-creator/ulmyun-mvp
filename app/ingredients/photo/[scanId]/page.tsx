import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { ScanReview } from "./scan-review";

// 확인 화면 (S10b, Q18): 건너뛸 수 없다. 체크 기본 켜짐, 이름 · 수량 · 단위를 고친다.
// [냉장고에 넣기]를 눌러야만 냉장고에 들어간다. 저장 뒤 담았어요 화면(S9c)
export default function ScanReviewPage({ params }: { params: Promise<{ scanId: string }> }) {
  return (
    <Page>
      <TextLink href="/ingredients/photo" className="-ml-2 self-start no-underline">
        ← 다시 찍기
      </TextLink>
      <Suspense fallback={<Loading />}>
        <ReviewContent params={params} />
      </Suspense>
    </Page>
  );
}

type Item = { id: string; name: string; quantity: number; unit: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ReviewContent({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  if (!UUID.test(scanId)) notFound();

  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  // 같은 집 사진만 (RLS)
  const supabase = await createClient();
  const { data: scan } = await supabase
    .from("photo_scans")
    .select("id, status, photo_path")
    .eq("id", scanId)
    .maybeSingle<{ id: string; status: string; photo_path: string }>();
  if (!scan) notFound();
  if (scan.status === "saved") redirect("/ingredients");
  if (scan.status !== "review") redirect("/ingredients/photo");

  const [{ data: items }, { data: signed }] = await Promise.all([
    supabase
      .from("photo_scan_items")
      .select("id, name, quantity, unit")
      .eq("scan_id", scan.id)
      .order("position")
      .returns<Item[]>(),
    supabase.storage.from("photo-scans").createSignedUrl(scan.photo_path, 600),
  ]);

  return (
    <>
      <PageTitle sub="필요 없는 품목은 꺼 주세요.">
        재료 {(items ?? []).length}개를 찾았어요
      </PageTitle>
      <ScanReview scanId={scan.id} items={items ?? []} photoUrl={signed?.signedUrl ?? null} />
    </>
  );
}
