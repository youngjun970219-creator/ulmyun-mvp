import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Refrigerator } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { summarizeChildDay, summaryLines, type DayRecord } from "@/lib/day-summary";
import { Card, Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { FeedbackOpened } from "./opened";

// 하루 피드백 (S29, Q17): 그날 두 사람이 남긴 기록의 사실 요약 + 남은 이유식 · 다 먹은 이유식 · 냉장고 링크
// 정해진 틀에 숫자와 이름만 채운다(AI 문장은 S30). 평가 · 지시 · 다음 시점 문구는 없다 (지킬 것 3)
// 같은 집 구성원만 본다: records · prepared_foods · members는 RLS가 같은 집만 읽게 한다
export default function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <Suspense fallback={<Loading />}>
        <FeedbackContent searchParams={searchParams} />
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
  if (addDays(raw, 0) !== raw) return today; // 2026-02-31 같은 날짜
  return raw > today ? today : raw;
}

// "12월 14일 월요일"
const dayLabel = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "long",
});
// "12월 13일"
const shortDayLabel = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
});
const noon = (day: string) => new Date(`${day}T12:00:00+09:00`);

type FoodRow = { name: string; count: number };

async function FeedbackContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const today = todayInKorea();
  const day = pickDay((await searchParams).date, today);
  const isToday = day === today;
  const from = koreaDayStartIso(day);
  const to = koreaDayStartIso(addDays(day, 1));

  const supabase = await createClient();
  const [{ data: children }, { data: records }, { data: members }, { data: left }, { data: finished }] =
    await Promise.all([
      supabase
        .from("children")
        .select("id, nickname")
        .eq("household_id", member.household_id)
        .is("deleted_at", null)
        .order("created_at")
        .returns<{ id: string; nickname: string }[]>(),
      supabase
        .from("records")
        .select("child_id, kind, started_at, ended_at, menu, detail, memo, created_by")
        .eq("household_id", member.household_id)
        .is("deleted_at", null)
        .not("child_id", "is", null)
        .gte("started_at", from)
        .lt("started_at", to)
        .returns<DayRecord[]>(),
      supabase
        .from("members")
        .select("user_id, display_name")
        .eq("household_id", member.household_id)
        .returns<{ user_id: string; display_name: string }[]>(),
      // 지금 남은 이유식 (S12). 그날의 남은 양은 따로 남지 않아 지난 날에도 지금 값을 보여 준다 [가정]
      supabase
        .from("prepared_foods")
        .select("name, count")
        .eq("household_id", member.household_id)
        .is("deleted_at", null)
        .gt("count", 0)
        .order("made_on")
        .order("created_at")
        .returns<FoodRow[]>(),
      // 그날 0개가 된 이유식 = 다 먹은 이유식
      supabase
        .from("prepared_foods")
        .select("name, count")
        .eq("household_id", member.household_id)
        .is("deleted_at", null)
        .eq("count", 0)
        .gte("updated_at", from)
        .lt("updated_at", to)
        .order("updated_at")
        .returns<FoodRow[]>(),
    ]);

  const names = new Map((members ?? []).map((m) => [m.user_id, m.display_name]));
  const nameOf = (id: string) => names.get(id) ?? "구성원";
  const rows = records ?? [];

  return (
    <>
      <PageTitle sub={isToday ? "오늘 지금까지 남긴 기록이에요." : "이날 남긴 기록이에요."}>
        {isToday ? "오늘 하루 정리" : "하루 정리"}
      </PageTitle>

      {/* 날짜 앞뒤 이동. 오늘보다 뒤로는 가지 않는다 */}
      <nav className="flex items-center justify-between gap-2" aria-label="날짜 바꾸기">
        <Link
          href={`/feedback?date=${addDays(day, -1)}`}
          className="flex min-h-11 items-center gap-0.5 rounded-field px-2 text-sm font-semibold text-muted active:bg-soft"
        >
          <ChevronLeft aria-hidden size={18} />
          {shortDayLabel.format(noon(addDays(day, -1)))}
        </Link>
        <p className="text-base font-bold">
          {dayLabel.format(noon(day))}
          {isToday && <span className="ml-1 text-coral">· 지금까지</span>}
        </p>
        {isToday ? (
          <span className="min-w-16" aria-hidden />
        ) : (
          <Link
            href={addDays(day, 1) === today ? "/feedback" : `/feedback?date=${addDays(day, 1)}`}
            className="flex min-h-11 items-center gap-0.5 rounded-field px-2 text-sm font-semibold text-muted active:bg-soft"
          >
            {shortDayLabel.format(noon(addDays(day, 1)))}
            <ChevronRight aria-hidden size={18} />
          </Link>
        )}
      </nav>

      {(children ?? []).length === 0 ? (
        <Card>
          <p className="text-muted">아직 아이가 없어요</p>
        </Card>
      ) : (
        (children ?? []).map((child) => {
          const lines = summaryLines(
            summarizeChildDay(
              rows.filter((r) => r.child_id === child.id),
              nameOf,
            ),
            isToday,
          );
          return (
            <Card key={child.id} title={child.nickname}>
              {lines.length === 0 ? (
                <p className="text-muted">기록 없음</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {lines.map((line) => (
                    <li key={line} className="leading-relaxed break-keep">
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })
      )}

      {/* 집 공통: 남은 이유식 · 다 먹은 이유식 · 남은 재료 링크 (S9) */}
      <Card title="우리 집">
        <p className="leading-relaxed break-keep">
          {isToday ? "남은 이유식" : "지금 남은 이유식"}:{" "}
          {(left ?? []).length
            ? (left ?? []).map((f) => `${f.name} ${f.count}개`).join(", ")
            : "없음"}
        </p>
        <p className="leading-relaxed break-keep">
          다 먹은 이유식:{" "}
          {(finished ?? []).length ? (finished ?? []).map((f) => f.name).join(", ") : "없음"}
        </p>
        <Link
          href="/ingredients"
          className="flex min-h-12 items-center justify-center gap-1 rounded-field bg-soft text-sm font-semibold active:bg-line"
        >
          <Refrigerator aria-hidden size={18} className="text-coral" />
          남은 재료 보기
          <ChevronRight aria-hidden size={16} className="text-muted" />
        </Link>
      </Card>

      <FeedbackOpened date={day} isToday={isToday} records={rows.length} />
    </>
  );
}
