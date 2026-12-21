import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import {
  PATTERN_COLOR,
  PATTERN_NAME,
  PATTERN_RECORD_KINDS,
} from "@/lib/today-pattern";
import { addDays, toWeekDays, type WeekRow } from "@/lib/week-pattern";
import {
  Card,
  Loading,
  Page,
  PageTitle,
  TextLink,
  buttonClass,
} from "@/components/ui";
import { PatternViewed } from "./pattern-viewed";

// 기록 모아보기 · 생활 패턴 (S55a, docs/11 6-3): 최근 7일, 날짜별 세로 띠(0시~24시), 범례.
// 들어오는 길은 캘린더 탭 바로가기(12/21 사용자 결정 "캘린더에 임시 바로가기", S45 전까지).
// 그래프 탭은 S32~S34, 요약 탭은 S55b에서 더한다. 예측선 · "다음" 없음 (지킬 것 3)
export default function PatternsPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; end?: string }>;
}) {
  return (
    <Page>
      <TextLink href="/calendar" className="-ml-2 self-start no-underline">
        ← 캘린더
      </TextLink>
      <Suspense fallback={<Loading />}>
        <PatternsContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// 주소의 마지막 날. 없거나 이상하거나 오늘보다 뒤면 오늘
function pickEnd(raw: string | undefined, today: string) {
  if (!raw || !DAY_RE.test(raw) || addDays(raw, 0) !== raw) return today;
  return raw > today ? today : raw;
}

function shortDay(day: string) {
  const [, m, d] = day.split("-").map(Number);
  return `${m}월 ${d}일`;
}

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const HOURS = [0, 6, 12, 18, 24];
const LANES = ["sleep", "feed", "dot"] as const;

async function PatternsContent({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; end?: string }>;
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const params = await searchParams;
  const today = todayInKorea();
  const end = pickEnd(params.end, today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));

  const supabase = await createClient();
  const [{ data: kids }, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null)
      .order("created_at")
      .returns<{ id: string; nickname: string }[]>(),
    cookies(),
  ]);
  const list = kids ?? [];
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child =
    list.find((k) => k.id === params.child) ??
    list.find((k) => k.id === savedId) ??
    list[0] ??
    null;

  if (!child) {
    return (
      <Card className="items-center gap-2 py-8 text-center">
        <p className="text-lg font-semibold">아이를 먼저 추가해 주세요</p>
      </Card>
    );
  }

  // 첫날 하루 전 0시부터: 전날 밤 시작해 첫날로 이어진 잠도 그린다
  const { data: rows } = await supabase
    .from("records")
    .select("id, kind, started_at, ended_at")
    .eq("child_id", child.id)
    .in("kind", PATTERN_RECORD_KINDS)
    .is("deleted_at", null)
    .gte("started_at", koreaDayStartIso(addDays(days[0], -1)))
    .lt("started_at", koreaDayStartIso(addDays(end, 1)))
    .order("started_at")
    .returns<WeekRow[]>();

  const week = toWeekDays(rows ?? [], days, member.health_consent);
  const link = (e: string, c = child.id) => `/patterns?child=${c}&end=${e}`;
  const nextEnd = addDays(end, 7) > today ? today : addDays(end, 7);
  const pct = (min: number) => `${(min / 1440) * 100}%`;

  return (
    <>
      <PatternViewed />
      <PageTitle sub="날짜마다 0시부터 24시까지 언제 먹고 자고 기저귀를 갈았는지 보여 줘요.">
        기록 모아보기
      </PageTitle>

      {/* 탭: 지금은 생활 패턴 하나. 그래프(S32~S34) · 요약(S55b)은 나중에 더한다 */}
      <div className="flex gap-2 border-b border-line">
        <span className="border-b-2 border-coral px-1 pb-2 font-semibold">
          생활 패턴
        </span>
      </div>

      {list.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="아이 고르기">
          {list.map((k) => (
            <Link
              key={k.id}
              href={link(end, k.id)}
              aria-current={k.id === child.id ? "page" : undefined}
              className={`${buttonClass.small} ${k.id === child.id ? "border-coral bg-coral-soft" : ""}`}
            >
              {k.nickname}
            </Link>
          ))}
        </div>
      )}

      <nav
        className="flex items-center justify-between gap-2"
        aria-label="기간 바꾸기"
      >
        <Link
          href={link(addDays(end, -7))}
          className={buttonClass.small}
          aria-label="이전 7일"
        >
          <ChevronLeft aria-hidden size={18} />
        </Link>
        <p className="text-center font-semibold">
          {end === today ? "최근 7일 · " : ""}
          {shortDay(days[0])} ~ {shortDay(end)}
        </p>
        {end < today ? (
          <Link
            href={link(nextEnd)}
            className={buttonClass.small}
            aria-label="다음 7일"
          >
            <ChevronRight aria-hidden size={18} />
          </Link>
        ) : (
          <span className="w-11" aria-hidden />
        )}
      </nav>

      <Card className="gap-3">
        <div className="flex gap-1">
          {/* 시각 눈금 */}
          <div className="relative mt-10 h-96 w-6 shrink-0 text-[10px] text-muted">
            {HOURS.map((h) => (
              <span
                key={h}
                className="absolute right-0 -translate-y-1/2 tabular-nums"
                style={{ top: pct(h * 60) }}
              >
                {h}
              </span>
            ))}
          </div>
          {week.days.map((d) => {
            const wd = WEEKDAY[new Date(`${d.day}T12:00:00+09:00`).getUTCDay()];
            const isToday = d.day === today;
            return (
              <div
                key={d.day}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
              >
                <div
                  className={`flex h-9 flex-col items-center text-[11px] leading-tight ${isToday ? "font-bold text-ink" : "text-muted"}`}
                >
                  <span>{Number(d.day.slice(8))}</span>
                  <span>{wd}</span>
                </div>
                <div
                  className="relative grid h-96 w-full grid-cols-3 gap-px overflow-hidden rounded-md bg-soft"
                  role="img"
                  aria-label={`${shortDay(d.day)} ${d.spans.length + d.dots.length === 0 ? "기록 없음" : ""}`}
                >
                  {LANES.map((lane) => (
                    <div key={lane} className="relative">
                      {lane !== "dot"
                        ? d.spans
                            .filter((s) => s.group === lane)
                            .map((s) => (
                              <span
                                key={`${s.id}-${d.day}`}
                                className="absolute inset-x-0 rounded-sm"
                                style={{
                                  top: pct(s.fromMin),
                                  height: pct(s.toMin - s.fromMin),
                                  minHeight: 3,
                                  background: PATTERN_COLOR[s.group],
                                }}
                              />
                            ))
                        : d.dots.map((t) => (
                            <span
                              key={t.id}
                              className="absolute inset-x-0 h-[3px] -translate-y-1/2 rounded-full"
                              style={{
                                top: pct(t.atMin),
                                background: PATTERN_COLOR[t.group],
                              }}
                            />
                          ))}
                    </div>
                  ))}
                  {/* 6시간 눈금선 */}
                  {[6, 12, 18].map((h) => (
                    <span
                      key={h}
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line"
                      style={{ top: pct(h * 60) }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {week.groups.length > 0 ? (
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted">
            {week.groups.map((g) => (
              <li key={g} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ background: PATTERN_COLOR[g] }}
                />
                {PATTERN_NAME[g]}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center text-sm text-muted">
            이 7일 동안 남긴 기록이 없어요
          </p>
        )}
        <p className="text-center text-xs text-muted break-keep">
          띠 한 칸에 왼쪽부터 잠 · 수유 · 그 밖의 기록(이유식 · 밥
          {member.health_consent ? " · 기저귀 · 약" : ""})이 있어요
        </p>
      </Card>
    </>
  );
}
