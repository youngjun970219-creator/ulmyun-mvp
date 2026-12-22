import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { mustRead } from "@/lib/must-read";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { durationText } from "@/lib/elapsed";
import { addDays } from "@/lib/week-pattern";
import { FEEDING_CHART_KINDS, dailyFeeding, type FeedingRow } from "@/lib/feeding-chart";
import { dailySleepDiaper, type SleepDiaperRow } from "@/lib/sleep-diaper-chart";
import { PATTERN_COLOR } from "@/lib/today-pattern";
import { Card, Loading, Page, PageTitle, TextLink, buttonClass } from "@/components/ui";
import { BarChart } from "../bar-chart";
import { loadPatternChild } from "../child";
import { PatternViewed } from "../pattern-viewed";
import { PatternTabs } from "../tabs";

type SearchParams = Promise<{ child?: string; range?: string; view?: string }>;

// 기록 모아보기 › 그래프 (docs/11 6-3). 평균 · 비교 · 판정 문장 없음(Q23)
// - 수유량(S32): 날짜별 분유 ml · 모유 분/횟수 · 이유식·밥 횟수. 유축 ml은 그 기간에 기록이 있을 때만(12/22 사용자 결정)
// - 수면 · 기저귀(S33, view=sleep): 날짜별 잔 시간/횟수 · 소변/대변 횟수. 기저귀는 건강 정보 동의한 사람만(Q14)
export default function PatternGraphPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Page>
      <TextLink href="/calendar" className="-ml-2 self-start no-underline">
        ← 캘린더
      </TextLink>
      <Suspense fallback={<Loading />}>
        <GraphContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

const VIEWS = [
  { id: "feeding", name: "수유량", sub: "날짜마다 얼마나 먹었는지 기록한 그대로 보여 줘요." },
  { id: "sleep", name: "수면 · 기저귀", sub: "날짜마다 얼마나 자고 기저귀를 갈았는지 기록한 그대로 보여 줘요." },
] as const;
type View = (typeof VIEWS)[number]["id"];

async function GraphContent({ searchParams }: { searchParams: SearchParams }) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const params = await searchParams;
  const view = VIEWS.find((v) => v.id === params.view) ?? VIEWS[0];
  const range = params.range === "30" ? 30 : 7;
  const today = todayInKorea();
  const days = Array.from({ length: range }, (_, i) => addDays(today, i - range + 1));
  const { list, child } = await loadPatternChild(params.child);

  if (!child) {
    return (
      <Card className="items-center gap-2 py-8 text-center">
        <p className="text-lg font-semibold">아이를 먼저 추가해 주세요</p>
      </Card>
    );
  }

  const link = (to: { view?: View; range?: number; child?: string }) =>
    `/patterns/graph?child=${to.child ?? child.id}&view=${to.view ?? view.id}&range=${to.range ?? range}`;
  const chip = (on: boolean) => `${buttonClass.small} ${on ? "border-coral bg-coral-soft" : ""}`;

  return (
    <>
      <PatternViewed event={view.id === "sleep" ? "sleep_diaper" : "feeding"} range={range} />
      <PageTitle sub={view.sub}>기록 모아보기</PageTitle>
      <PatternTabs active="graph" childId={child.id} />

      {list.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="아이 고르기">
          {list.map((k) => (
            <Link
              key={k.id}
              href={link({ child: k.id })}
              aria-current={k.id === child.id ? "page" : undefined}
              className={chip(k.id === child.id)}
            >
              {k.nickname}
            </Link>
          ))}
        </div>
      )}

      <div className="flex gap-2" aria-label="그래프 고르기">
        {VIEWS.map((v) => (
          <Link
            key={v.id}
            href={link({ view: v.id })}
            aria-current={v.id === view.id ? "page" : undefined}
            className={`${chip(v.id === view.id)} flex-1`}
          >
            {v.name}
          </Link>
        ))}
      </div>

      <div className="flex gap-2" aria-label="기간 고르기">
        {[7, 30].map((r) => (
          <Link
            key={r}
            href={link({ range: r })}
            aria-current={r === range ? "page" : undefined}
            className={`${chip(r === range)} flex-1`}
          >
            {r}일
          </Link>
        ))}
      </div>

      {view.id === "sleep" ? (
        <SleepDiaperCharts childId={child.id} days={days} showDiaper={member.health_consent} />
      ) : (
        <FeedingCharts childId={child.id} days={days} />
      )}
    </>
  );
}

// 그 기간에 시작한 기록만 읽는다 (같은 집만, RLS)
async function loadRows<T>(childId: string, kinds: string[], days: string[]) {
  const supabase = await createClient();
  const read = await supabase
    .from("records")
    .select("kind, started_at, ended_at, detail")
    .eq("child_id", childId)
    .in("kind", kinds)
    .is("deleted_at", null)
    .gte("started_at", koreaDayStartIso(days[0]))
    .lt("started_at", koreaDayStartIso(addDays(days[days.length - 1], 1)))
    .returns<T[]>();
  mustRead(read);
  return (read.data ?? []) as T[];
}

// 7일은 날마다, 30일은 5일마다 날짜 숫자 [가정]
function dayLabels(days: string[]) {
  return days.map((d, i) =>
    days.length === 7 || (days.length - 1 - i) % 5 === 0
      ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`
      : "",
  );
}

const withUnit = (unit: string) => (v: number) => `${v.toLocaleString("ko-KR")}${unit}`;
// 잠 막대 위 숫자: 시간 단위 소수 한 자리 "10.5" [가정]. 정확한 값은 "가장 많은 날 10시간 30분"처럼 적는다
const hoursText = (minutes: number) => String(Math.max(1, Math.round(minutes / 6)) / 10);

async function FeedingCharts({ childId, days }: { childId: string; days: string[] }) {
  const daily = dailyFeeding(await loadRows<FeedingRow>(childId, FEEDING_CHART_KINDS, days), days);
  const week = days.length === 7;
  const common = { labels: dayLabels(days), showValues: week };

  return (
    <>
      <BarChart
        {...common}
        title="분유"
        series={[{ name: "분유", color: PATTERN_COLOR.feed, values: daily.map((d) => d.formulaMl) }]}
        maxText={withUnit("ml")}
        emptyText={daily.some((d) => d.formulaCount > 0) ? "양(ml)을 적은 분유 기록이 없어요" : undefined}
      />
      {daily.some((d) => d.pumpMl > 0) && (
        <BarChart
          {...common}
          title="유축"
          series={[{ name: "유축", color: "#d98cb3", values: daily.map((d) => d.pumpMl) }]}
          maxText={withUnit("ml")}
        />
      )}
      <BarChart
        {...common}
        title="모유 (분)"
        series={[{ name: "모유", color: "#f2a38f", values: daily.map((d) => d.breastMinutes) }]}
        maxText={withUnit("분")}
        emptyText={daily.some((d) => d.breastCount > 0) ? "끝 시각이 있는 모유 기록이 없어요" : undefined}
        subs={daily.map((d) => (d.breastCount > 0 && week ? `${d.breastCount}번` : ""))}
      />
      <BarChart
        {...common}
        title="이유식 · 밥 · 간식 (번)"
        series={[{ name: "이유식 · 밥 · 간식", color: PATTERN_COLOR.meal, values: daily.map((d) => d.mealCount) }]}
        maxText={withUnit("번")}
      />
    </>
  );
}

async function SleepDiaperCharts({
  childId,
  days,
  showDiaper,
}: {
  childId: string;
  days: string[];
  showDiaper: boolean;
}) {
  const kinds = showDiaper ? ["sleep", "diaper"] : ["sleep"];
  const daily = dailySleepDiaper(await loadRows<SleepDiaperRow>(childId, kinds, days), days);
  const week = days.length === 7;
  const common = { labels: dayLabels(days), showValues: week };

  return (
    <>
      <BarChart
        {...common}
        title="잠 (시간)"
        series={[{ name: "잠", color: PATTERN_COLOR.sleep, values: daily.map((d) => d.sleepMinutes) }]}
        valueText={hoursText}
        maxText={durationText}
        emptyText={daily.some((d) => d.sleepCount > 0) ? "끝 시각이 있는 잠 기록이 없어요" : undefined}
        subs={daily.map((d) => (d.sleepCount > 0 && week ? `${d.sleepCount}번` : ""))}
      />
      {showDiaper && (
        <BarChart
          {...common}
          title="기저귀 (번)"
          series={[
            { name: "소변", color: PATTERN_COLOR.diaper, values: daily.map((d) => d.pee) },
            { name: "대변", color: "#a98467", values: daily.map((d) => d.poo) },
          ]}
        />
      )}
    </>
  );
}
