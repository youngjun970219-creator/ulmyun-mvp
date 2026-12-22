import Link from "next/link";
import { Fragment, Suspense } from "react";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Refrigerator } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { RefreshOnReturn } from "@/app/refresh-on-return";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { summaryLines } from "@/lib/day-summary";
import { childLetterDay, loadLetterDay } from "@/lib/letter-batch";
import { koreaDayOf } from "@/lib/daily-letter";
import { Card, Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { FeedbackOpened } from "./opened";
import { DailyLetter } from "./letter";

// 하루 피드백 (S29, Q17): 그날 두 사람이 남긴 기록의 사실 요약 + 남은 이유식 · 다 먹은 이유식 · 냉장고 링크
// 정해진 틀에 숫자와 이름만 채운다. 평가 · 지시 · 다음 시점 문구는 없다 (지킬 것 3)
// S30 · S30d: 지난 날짜에는 아이마다 요약 위에 진료 신호(늘) + 육아 비서 편지 · 챙길 것(편지 동의를 켠 집만, ./letter.tsx)
// 같은 집 구성원만 본다: records · prepared_foods · members는 RLS가 같은 집만 읽게 한다
export default function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  return (
    <Page>
      <RefreshOnReturn />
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
  const [data, { data: left }, { data: finished }, { data: household }] = await Promise.all([
    // 아이 · 구성원 · 그날 앞 7일~그날 기록 · 진료 신호 규칙 · 돌봄 사실 · 개월 기준 (S30 · S30d)
    // 로그인한 사람의 연결로 읽는다: RLS가 같은 집만 읽게 한다
    loadLetterDay(supabase, member.household_id, day),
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
    // 편지 동의 (S30, 집 단위)
    supabase
      .from("households")
      .select("letter_enabled")
      .eq("id", member.household_id)
      .maybeSingle<{ letter_enabled: boolean }>(),
  ]);

  // 읽기 실패를 "기록 없음"으로 보여 주지 않는다 (S71)
  if (data.failed) throw new Error("하루 정리 읽기 실패");
  const children = data.children;
  const rows = data.history.filter((r) => koreaDayOf(r.started_at) === day);
  const letterOn = household?.letter_enabled === true;

  return (
    <>
      <PageTitle
        sub={
          isToday ? "오늘 지금까지 남긴 기록이에요." : "이날 남긴 기록이에요."
        }
      >
        {isToday ? "오늘 하루 정리" : "하루 정리"}
      </PageTitle>

      {/* 날짜 앞뒤 이동. 오늘보다 뒤로는 가지 않는다 */}
      <nav
        className="flex items-center justify-between gap-2"
        aria-label="날짜 바꾸기"
      >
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
            href={
              addDays(day, 1) === today
                ? "/feedback"
                : `/feedback?date=${addDays(day, 1)}`
            }
            className="flex min-h-11 items-center gap-0.5 rounded-field px-2 text-sm font-semibold text-muted active:bg-soft"
          >
            {shortDayLabel.format(noon(addDays(day, 1)))}
            <ChevronRight aria-hidden size={18} />
          </Link>
        )}
      </nav>

      {isToday && letterOn && (
        <p className="text-center text-sm text-muted">
          하루가 끝나면 편지가 도착해요
        </p>
      )}

      {children.length === 0 ? (
        <Card>
          <p className="text-muted">아직 아이가 없어요</p>
        </Card>
      ) : (
        children.map((child) => {
          const built = childLetterDay(data, child, day);
          const lines = summaryLines(built.summary, isToday);
          return (
            <Fragment key={child.id}>
              {!isToday && (
                <Suspense
                  fallback={
                    <p className="rounded-card bg-coral-soft/60 px-4 py-3 text-sm text-muted">
                      {child.nickname}의 하루 편지를 불러오고 있어요
                    </p>
                  }
                >
                  <DailyLetter
                    householdId={member.household_id}
                    child={child}
                    day={day}
                    built={built}
                    letterOn={letterOn}
                    foodsLeft={left ?? []}
                  />
                </Suspense>
              )}
              <Card title={child.nickname}>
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
            </Fragment>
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
          {(finished ?? []).length
            ? (finished ?? []).map((f) => f.name).join(", ")
            : "없음"}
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
