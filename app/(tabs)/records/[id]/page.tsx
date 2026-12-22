import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { mustRead } from "@/lib/must-read";
import {
  FEED_KINDS,
  HEALTH_KINDS,
  RECORD_COLUMNS,
  koreaDayOfIso,
  koreaLocalMinute,
  recordSummary,
  recordTimeText,
  type RecordRow,
} from "@/lib/record-text";
import { withSubject } from "@/lib/names";
import { Card, Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";
import { DeleteRecord, EditRecordForm } from "./forms";

// 기록 고치기 · 지우기 (S26, Q11): 같은 집 누구나, 언제든. 남이 남긴 것도 고친다. 알림 없음.
// 먹이기는 기록하기 시트의 고치기 모드(S42)로 열고, 그 밖의 종류는 여기서 모든 칸을 고친다(12/15 사용자 결정)
type SearchParams = Promise<{ from?: string }>;

export default function RecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <RecordContent params={params} searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function RecordContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const { id } = await params;
  // 홈 오늘 패턴 칩에서 열었으면(S31b) 돌아갈 곳이 홈
  const fromHome = (await searchParams).from === "home";
  const supabase = await createClient();
  const recordRead = /^[0-9a-f-]{36}$/.test(id)
    ? await supabase
        .from("records")
        .select(RECORD_COLUMNS)
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle<RecordRow>()
    : { data: null, error: null };
  mustRead(recordRead);
  const r = recordRead.data;

  // 지운 아이의 기록은 옛 주소로도 보이지 않는다 (S59, Q40)
  const kidRead = r?.child_id
    ? await supabase
        .from("children")
        .select("nickname, deleted_at")
        .eq("id", r.child_id)
        .maybeSingle<{ nickname: string; deleted_at: string | null }>()
    : { data: null, error: null };
  mustRead(kidRead);
  const kid = kidRead.data;

  if (!r || kid?.deleted_at || (HEALTH_KINDS.includes(r.kind) && !member.health_consent)) {
    return (
      <>
        <TextLink href="/today" className="-ml-2 self-start no-underline">
          ← 오늘 기록
        </TextLink>
        <Card className="items-center gap-2 py-8 text-center">
          <p className="text-lg font-semibold">기록을 찾을 수 없어요</p>
          <p className="text-sm text-muted break-keep">
            지워졌거나, 우리 집 기록이 아니거나, 건강 정보에 동의한 사람만 볼 수 있는 기록이에요.
          </p>
        </Card>
      </>
    );
  }

  const { data: members } = await supabase
    .from("members")
    .select("user_id, display_name")
    .returns<{ user_id: string; display_name: string }[]>();
  const nameOf = new Map((members ?? []).map((m) => [m.user_id, m.display_name]));
  const by = r.created_by === user.id ? "내가" : withSubject(nameOf.get(r.created_by) ?? "구성원");
  const editedBy = r.edited_by ? (r.edited_by === user.id ? "내가" : withSubject(nameOf.get(r.edited_by) ?? "구성원")) : null;
  const back = fromHome
    ? "/"
    : `/today?${r.child_id ? `child=${r.child_id}&` : ""}date=${koreaDayOfIso(r.started_at)}`;
  const isFeed = FEED_KINDS.includes(r.kind);

  return (
    <>
      <TextLink href={back} className="-ml-2 self-start no-underline">
        {fromHome ? "← 홈" : "← 그날 기록"}
      </TextLink>
      <PageTitle sub={`${kid?.nickname ? `${kid.nickname} · ` : ""}${recordTimeText(r)}`}>
        {recordSummary(r)}
      </PageTitle>
      <p className="-mt-3 text-sm text-muted break-keep">
        {by} 남겼어요{editedBy ? ` · ${editedBy} 고쳤어요` : ""}
      </p>

      {isFeed ? (
        <Link href={`/record?edit=${r.id}&back=today`} className={buttonClass.primary}>
          고치기
        </Link>
      ) : r.kind === "pump" ? null : (
        <EditRecordForm
          backHome={fromHome}
          record={{
            id: r.id,
            kind: r.kind,
            start: koreaLocalMinute(r.started_at),
            startIso: r.started_at,
            end: r.ended_at ? koreaLocalMinute(r.ended_at) : null,
            endIso: r.ended_at,
            memo: r.memo,
            detail: r.detail ?? {},
          }}
        />
      )}

      <DeleteRecord id={r.id} backHome={fromHome} />
    </>
  );
}
