import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { addDays } from "@/lib/week-pattern";
import {
  FEEDING_CHART_KINDS,
  dailyFeeding,
  type FeedingRow,
} from "@/lib/feeding-chart";
import { PATTERN_COLOR } from "@/lib/today-pattern";
import {
  Card,
  Loading,
  Page,
  PageTitle,
  TextLink,
  buttonClass,
} from "@/components/ui";
import { BarChart } from "../bar-chart";
import { loadPatternChild } from "../child";
import { PatternViewed } from "../pattern-viewed";
import { PatternTabs } from "../tabs";

// 기록 모아보기 › 그래프 (S32, docs/11 6-3): 날짜별 분유 ml · 모유 분/횟수 · 이유식·밥 횟수 막대.
// 유축 ml은 그 기간에 유축 기록이 있을 때만(12/22 사용자 결정, 유축 기록은 S19). 평균 · 비교 문장 없음(Q23)
export default function PatternGraphPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; range?: string }>;
}) {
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

async function GraphContent({
  searchParams,
}: {
  searchParams: Promise<{ child?: string; range?: string }>;
}) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const params = await searchParams;
  const range = params.range === "30" ? 30 : 7;
  const today = todayInKorea();
  const days = Array.from({ length: range }, (_, i) =>
    addDays(today, i - range + 1),
  );
  const { list, child } = await loadPatternChild(params.child);

  if (!child) {
    return (
      <Card className="items-center gap-2 py-8 text-center">
        <p className="text-lg font-semibold">아이를 먼저 추가해 주세요</p>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("records")
    .select("kind, started_at, ended_at, detail")
    .eq("child_id", child.id)
    .in("kind", FEEDING_CHART_KINDS)
    .is("deleted_at", null)
    .gte("started_at", koreaDayStartIso(days[0]))
    .lt("started_at", koreaDayStartIso(addDays(today, 1)))
    .returns<FeedingRow[]>();
  const daily = dailyFeeding(rows ?? [], days);

  const link = (r: number, c = child.id) =>
    `/patterns/graph?child=${c}&range=${r}`;
  // 7일은 날마다, 30일은 5일마다 날짜 숫자 [가정]
  const labels = days.map((d, i) =>
    range === 7 || (range - 1 - i) % 5 === 0
      ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`
      : "",
  );
  const hasPump = daily.some((d) => d.pumpMl > 0);

  return (
    <>
      <PatternViewed event="feeding" range={range} />
      <PageTitle sub="날짜마다 얼마나 먹었는지 기록한 그대로 보여 줘요.">
        기록 모아보기
      </PageTitle>
      <PatternTabs active="graph" childId={child.id} />

      {list.length > 1 && (
        <div className="flex flex-wrap gap-2" aria-label="아이 고르기">
          {list.map((k) => (
            <Link
              key={k.id}
              href={link(range, k.id)}
              aria-current={k.id === child.id ? "page" : undefined}
              className={`${buttonClass.small} ${k.id === child.id ? "border-coral bg-coral-soft" : ""}`}
            >
              {k.nickname}
            </Link>
          ))}
        </div>
      )}

      <div className="flex gap-2" aria-label="기간 고르기">
        {[7, 30].map((r) => (
          <Link
            key={r}
            href={link(r)}
            aria-current={r === range ? "page" : undefined}
            className={`${buttonClass.small} flex-1 ${r === range ? "border-coral bg-coral-soft" : ""}`}
          >
            {r}일
          </Link>
        ))}
      </div>

      <BarChart
        title="분유"
        unit="ml"
        color={PATTERN_COLOR.feed}
        values={daily.map((d) => d.formulaMl)}
        emptyText={
          daily.some((d) => d.formulaCount > 0)
            ? "양(ml)을 적은 분유 기록이 없어요"
            : undefined
        }
        labels={labels}
        showValues={range === 7}
      />
      {hasPump && (
        <BarChart
          title="유축"
          unit="ml"
          color="#d98cb3"
          values={daily.map((d) => d.pumpMl)}
          labels={labels}
          showValues={range === 7}
        />
      )}
      <BarChart
        title="모유 (분)"
        unit="분"
        color="#f2a38f"
        values={daily.map((d) => d.breastMinutes)}
        emptyText={
          daily.some((d) => d.breastCount > 0)
            ? "끝 시각이 있는 모유 기록이 없어요"
            : undefined
        }
        subs={daily.map((d) =>
          d.breastCount > 0 && range === 7 ? `${d.breastCount}번` : "",
        )}
        labels={labels}
        showValues={range === 7}
      />
      <BarChart
        title="이유식 · 밥 · 간식 (번)"
        unit="번"
        color={PATTERN_COLOR.meal}
        values={daily.map((d) => d.mealCount)}
        labels={labels}
        showValues={range === 7}
      />
    </>
  );
}
