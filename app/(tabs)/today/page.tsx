import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { mustRead } from "@/lib/must-read";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { callingName } from "@/lib/names";
import {
  HEALTH_KINDS,
  RECORD_COLUMNS,
  recordSummary,
  recordTimeText,
  type RecordRow,
} from "@/lib/record-text";
import { Card, Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";

// 오늘 기록 보기 (S26, Q7 · Q11): 고른 아이의 그날 모든 종류 기록을 시간순으로. 날짜 앞뒤 이동.
// 줄을 누르면 /records/[id]에서 고치고 지운다. 고친 기록에는 "고침"이 붙는다.
// 기저귀 · 약 · 체온 · 성장은 건강 정보에 동의한 사람에게만 보인다(Q14). 같은 집 기록만 읽힌다(RLS)
export default function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; date?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <Suspense fallback={<Loading />}>
        <TodayContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// 주소의 날짜. 없거나 이상하거나 오늘보다 뒤면 오늘
function pickDay(raw: string | undefined, today: string) {
  if (!raw || !DAY_RE.test(raw)) return today;
  if (addDays(raw, 0) !== raw) return today;
  return raw > today ? today : raw;
}

const dayLabel = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "long",
});

async function TodayContent({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; date?: string }>;
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const params = await searchParams;
  const today = todayInKorea();
  const day = pickDay(params.date, today);
  const isToday = day === today;

  const supabase = await createClient();
  const [kidsRead, { data: members }, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at")
      .returns<{ id: string; nickname: string }[]>(),
    supabase.from("members").select("user_id, display_name").returns<{ user_id: string; display_name: string }[]>(),
    cookies(),
  ]);
  mustRead(kidsRead);
  const list = kidsRead.data ?? [];
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child =
    list.find((k) => k.id === params.child) ?? list.find((k) => k.id === savedId) ?? list[0] ?? null;

  if (!child) {
    return (
      <Card className="items-center gap-2 py-8 text-center">
        <p className="text-lg font-semibold">아이를 먼저 추가해 주세요</p>
      </Card>
    );
  }

  const rowsRead = await supabase
    .from("records")
    .select(RECORD_COLUMNS)
    .eq("child_id", child.id)
    .is("deleted_at", null)
    .gte("started_at", koreaDayStartIso(day))
    .lt("started_at", koreaDayStartIso(addDays(day, 1)))
    .order("started_at")
    .returns<RecordRow[]>();
  mustRead(rowsRead);
  const records = (rowsRead.data ?? []).filter((r) => member.health_consent || !HEALTH_KINDS.includes(r.kind));
  const nameOf = new Map((members ?? []).map((m) => [m.user_id, m.display_name]));
  const link = (d: string, c = child.id) => `/today?child=${c}&date=${d}`;

  return (
    <>
      <PageTitle sub={`${callingName(child.nickname)}의 기록을 시간순으로 보여 줘요. 누르면 고치거나 지울 수 있어요.`}>
        {isToday ? "오늘 기록" : "그날 기록"}
      </PageTitle>

      {list.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="아이 고르기">
          {list.map((k) => (
            <Link
              key={k.id}
              href={link(day, k.id)}
              aria-current={k.id === child.id ? "page" : undefined}
              className={`${buttonClass.small} ${k.id === child.id ? "border-coral bg-coral-soft" : ""}`}
            >
              {k.nickname}
            </Link>
          ))}
        </div>
      )}

      <nav className="flex items-center justify-between gap-2" aria-label="날짜 바꾸기">
        <Link
          href={link(addDays(day, -1))}
          className="flex min-h-11 items-center gap-0.5 rounded-field px-2 text-sm font-semibold text-muted active:bg-soft"
        >
          <ChevronLeft aria-hidden size={18} />
          전날
        </Link>
        <p className="font-bold">{dayLabel.format(new Date(`${day}T12:00:00+09:00`))}</p>
        {isToday ? (
          <span className="w-16" />
        ) : (
          <Link
            href={link(addDays(day, 1))}
            className="flex min-h-11 items-center gap-0.5 rounded-field px-2 text-sm font-semibold text-muted active:bg-soft"
          >
            다음 날
            <ChevronRight aria-hidden size={18} />
          </Link>
        )}
      </nav>

      {records.length === 0 ? (
        <Card className="items-center py-8 text-center">
          <p className="text-muted">이 날 남긴 기록이 없어요.</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {records.map((r) => (
            <li key={r.id}>
              <Link
                href={`/records/${r.id}`}
                className="flex items-center gap-3 rounded-card bg-card px-4 py-3 shadow-card active:bg-soft"
              >
                <span className="w-28 shrink-0 text-sm text-muted">{recordTimeText(r)}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold break-keep">{recordSummary(r)}</span>
                  <span className="text-sm text-muted break-keep">
                    {nameOf.get(r.created_by) ?? "구성원"}
                    {r.memo && r.kind !== "note" ? ` · ${r.memo}` : ""}
                  </span>
                </span>
                {r.edited_at && (
                  <span className="shrink-0 rounded-pill bg-soft px-2 py-0.5 text-xs font-semibold text-muted">
                    고침
                  </span>
                )}
                <ChevronRight aria-hidden size={18} className="shrink-0 text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
