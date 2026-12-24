import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Cake, ChevronRight, ClipboardList, CookingPot, ListChecks, Plus, Refrigerator } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { allergyText } from "@/lib/allergens";
import { daysTogether, shortAgeText } from "@/lib/age";
import { latestAnniversary } from "@/lib/anniversary";
import { PATTERN_RECORD_KINDS, toPatternItems, type PatternRow } from "@/lib/today-pattern";
import { getChildrenStatus } from "@/lib/child-status";
import { koreaDayStartIso, todayInKorea } from "@/lib/korea-date";
import { callingName } from "@/lib/names";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { Card, Loading, Page, buttonClass } from "@/components/ui";
import { SavedToast } from "@/app/saved-toast";
import { ChildHome } from "./child-picker";
import { ChildCard } from "./child-card";
import { HomeOpened } from "./home-opened";
import { childPhotoUrl } from "@/lib/child-photo";
import { madeOnText } from "@/lib/prepared-foods";
import { FedButton } from "./fed-button";
import { PushCard } from "./push-card";
import { TodayPattern } from "./today-pattern";
import { mustRead } from "@/lib/must-read";
import { LoadFailed, ReloadButton } from "@/components/load-failed";
import { getHomeSignals } from "@/lib/home-signals";
import type { CareSignal } from "@/lib/care-signals";
import { CareSignalCard } from "@/components/care-signal-card";

// 홈 "오늘" (S40, docs/11 3장): 아이 바꾸기(사진 · 별명 ▾, 12/13 날짜 위로) → 머리(날짜 · "오늘") → 아이 카드(사진 · 별명 · D+ · 개월 · 상태 배지 · 상태 4칸 · 기록 버튼)
// 준비된 이유식 카드는 S43, 상태 칸을 채우는 기록은 S14부터
// 아이 정보 고치기·로그아웃은 설정과 아이 선택 시트에 있다 (S38, Q30)
export default function Home() {
  return (
    <Page withTabs>
      <Suspense fallback={<Loading />}>
        <HomeContent />
      </Suspense>
      <SavedToast />
    </Page>
  );
}

// "12월 11일 금요일"
const headerDate = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "long",
});

// 오늘 패턴 가운데 "12월 21일 (월)"
const patternDate = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "short",
});

function TodayHeader({ today }: { today: string }) {
  return (
    <header className="flex flex-col gap-1">
      <p className="text-sm font-medium text-muted">
        {headerDate.format(new Date(`${today}T12:00:00+09:00`))}
      </p>
      <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
        오늘
      </h1>
    </header>
  );
}

async function HomeContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [childrenRead, foodsRead, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select(
        "id, nickname, birth_date, allergy_status, allergies, allergy_other, eats, photo_path",
      )
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    // 준비된 이유식 공용 목록 (S14, Q7). 0개는 오늘(한국 시간) 0이 된 것만 "다 먹었어요"로 남긴다 (S43)
    supabase
      .from("prepared_foods")
      .select("id, name, count, made_on")
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .or(`count.gt.0,updated_at.gte.${koreaDayStartIso(todayInKorea())}`)
      .order("made_on", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<FoodRow[]>(),
    cookies(),
  ]);
  // 아이를 읽지 못하면 "아직 아이가 없어요"가 아니라 "불러오지 못했어요" (S71)
  mustRead(childrenRead);
  const children = childrenRead.data;
  const foods = foodsRead.data;
  const foodsFailed = Boolean(foodsRead.error);

  // 남은 것 먼저, 오늘 0이 된 것은 아래로
  const foodRows = [...(foods ?? [])].sort((a, b) => Number(b.count > 0) - Number(a.count > 0));
  // 테스트 숫자 home_opened (S14): 화면이 열렸을 때 브라우저에서 한 번
  const opened = (
    <HomeOpened
      childCount={children?.length ?? 0}
      foods={foodRows.filter((f) => f.count > 0).length}
    />
  );

  const today = todayInKorea();

  if (!children || children.length === 0) {
    return (
      <>
        <TodayHeader today={today} />
        <Card>
          <p className="text-lg font-semibold">아직 아이가 없어요</p>
          <p className="text-sm text-muted">
            아이를 추가하면 여기에서 기록을 볼 수 있어요.
          </p>
          <Link href="/children/new" className={buttonClass.primary}>
            <Plus aria-hidden size={22} className="mr-1" />
            아이 추가
          </Link>
        </Card>
        <PreparedFoodsCard foods={foodRows} failed={foodsFailed} child={null} />
        {opened}
      </>
    );
  }

  // 이 기기에서 마지막으로 고른 아이. 없거나 지워졌으면 먼저 추가한 아이
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child = children.find((c) => c.id === savedId) ?? children[0];

  // 아이마다 상태를 미리 읽어 두고, 시트에서 바꾸면 화면이 바로 바뀐다 (S35 방식)
  const { statuses, now: serverNow, failed: statusFailed } = await getChildrenStatus(
    member.household_id,
    children.map((c) => c.id),
  );
  // 진료 신호 (S30d): 지난 24시간 기록으로 계산. 아이 카드 위에 보인다
  // 오늘 패턴 (S31a): 어제 0시 이후 시작한 기록(자정을 넘어 오늘까지 이어진 것 포함) + 남긴 사람 이름
  const dayStartIso = koreaDayStartIso(today);
  const yesterdayStartIso = new Date(new Date(dayStartIso).getTime() - 86400000).toISOString();
  const [signals, patternRead, { data: memberRows }, { data: myDevices }] = await Promise.all([
    // 진료 신호를 읽지 못하면(null) 맨 위 안내 줄로 알린다: 신호가 없는 것과 다르다 (S71)
    getHomeSignals(member.household_id, children, serverNow).catch((e) => {
      console.error("[home] 진료 신호 읽기 실패", e);
      return null;
    }),
    supabase
      .from("records")
      .select("id, child_id, kind, started_at, ended_at, menu, memo, detail, created_by")
      .eq("household_id", member.household_id)
      .in("child_id", children.map((c) => c.id))
      .in("kind", PATTERN_RECORD_KINDS)
      .is("deleted_at", null)
      .gte("started_at", yesterdayStartIso)
      .order("started_at")
      .returns<PatternRow[]>(),
    supabase
      .from("members")
      .select("user_id, display_name")
      .eq("household_id", member.household_id)
      .returns<{ user_id: string; display_name: string }[]>(),
    // 알림 받는 내 기기 (S72). 행 단위 보안 때문에 내 것만 읽힌다
    supabase.from("push_subscriptions").select("endpoint").returns<{ endpoint: string }[]>(),
  ]);
  const patternRows = patternRead.data;
  const patternFailed = Boolean(patternRead.error);
  const anyFailed = statusFailed || patternFailed || foodsFailed || signals === null;
  const names = new Map((memberRows ?? []).map((m) => [m.user_id, m.display_name]));
  const nameOf = (id: string) => names.get(id) ?? "";
  const patternOf = (childId: string) =>
    toPatternItems(
      (patternRows ?? []).filter((r) => r.child_id === childId),
      dayStartIso,
      nameOf,
      member.health_consent,
    );

  // 알림 켜기 안내 (S72): 집에 다른 사람이 있을 때만. 내 기기를 읽지 못했으면 잘못 권하지 않게 숨긴다
  const pushCard =
    myDevices && (memberRows?.length ?? 0) > 1 ? (
      <PushCard
        publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
        savedEndpoints={myDevices.map((d) => d.endpoint)}
      />
    ) : null;

  return (
    <>
      <ChildHome
        header={<TodayHeader today={today} />}
        childList={children.map((c) => ({
          id: c.id,
          nickname: c.nickname,
          age: shortAgeText(c.birth_date, today),
          photoUrl: childPhotoUrl(c),
        }))}
        selectedId={child.id}
        panels={Object.fromEntries(
          children.map((c) => [
            c.id,
            <ChildPanel
              key={c.id}
              child={c}
              today={today}
              status={statuses[c.id]}
              statusFailed={statusFailed}
              anyFailed={anyFailed}
              foodsFailed={foodsFailed}
              serverNow={serverNow}
              foods={foodRows}
              healthConsent={member.health_consent}
              signals={signals?.[c.id] ?? []}
              pushCard={pushCard}
              pattern={
                patternFailed ? (
                  <LoadFailed />
                ) : (
                <TodayPattern
                  dateLine={patternDate.format(new Date(`${today}T12:00:00+09:00`))}
                  ageLine={[daysTogether(c.birth_date, today) && `D+${daysTogether(c.birth_date, today)}`, shortAgeText(c.birth_date, today)].filter(Boolean).join(" · ")}
                  items={patternOf(c.id)}
                  serverNow={serverNow}
                  dayStartMs={new Date(dayStartIso).getTime()}
                  healthConsent={member.health_consent}
                />
                )
              }
            />,
          ]),
        )}
      />
      <FeedbackBanner />
      {opened}
    </>
  );
}

// 배너 ⑦ (08 6장, S29): 하루 피드백 "오늘 하루 정리 보기". 초대 배너(S4)는 아직 홈에 없어 늘 보인다 [가정]
function FeedbackBanner() {
  return (
    <Link
      href="/feedback"
      className="flex min-h-14 items-center gap-3 rounded-card bg-coral-soft px-5 py-3 font-semibold active:bg-line"
    >
      <ClipboardList aria-hidden size={22} className="shrink-0 text-coral-dark" />
      <span className="flex-1">오늘 하루 정리 보기</span>
      <ChevronRight aria-hidden size={18} className="text-muted" />
    </Link>
  );
}

type HomeChild = {
  id: string;
  nickname: string;
  birth_date: string;
  allergy_status: string;
  allergies: string[] | null;
  allergy_other: string | null;
  eats: string[] | null;
  photo_path: string | null;
};

// 아이 한 명의 아이 카드
function ChildPanel({
  child,
  today,
  status,
  statusFailed,
  anyFailed,
  foodsFailed,
  serverNow,
  foods,
  healthConsent,
  signals,
  pushCard,
  pattern,
}: {
  healthConsent: boolean;
  signals: CareSignal[];
  pushCard: React.ReactNode;
  pattern: React.ReactNode;
  child: HomeChild;
  today: string;
  status: Parameters<typeof ChildCard>[0]["status"];
  statusFailed: boolean;
  /** 이 화면에서 하나라도 읽지 못했는지 (S71) */
  anyFailed: boolean;
  foodsFailed: boolean;
  serverNow: number;
  foods: FoodRow[];
}) {
  const age = shortAgeText(child.birth_date, today);
  const dDay = daysTogether(child.birth_date, today);

  return (
    <>
    {anyFailed && (
      <div role="alert" className="flex items-center gap-3 rounded-card bg-card px-5 py-3 shadow-card">
        <p className="min-w-0 flex-1 text-sm font-medium break-keep">일부 기록을 불러오지 못했어요.</p>
        <ReloadButton />
      </div>
    )}
    <CareSignalCard signals={signals} />
    {pushCard}
    <ChildCard
      childId={child.id}
      nickname={child.nickname}
      photoUrl={childPhotoUrl(child)}
      ageLine={[dDay && `D+${dDay}`, age].filter(Boolean).join(" · ")}
      allergies={allergyText(child)}
      drinksMilk={
        !child.eats || child.eats.length === 0 || child.eats.includes("breast") || child.eats.includes("formula")
      }
      status={status}
      statusFailed={statusFailed}
      serverNow={serverNow}
      healthConsent={healthConsent}
      eatsPrompt={
        // Q25: 지금 먹는 것이 비어 있는 아이는 여기서 한 번 묻는다. 고르면 사라진다. 푸시 없음
        (!child.eats || child.eats.length === 0) && (
          <Link
            href={`/children/${child.id}/edit`}
            className="rounded-field bg-coral-soft px-4 py-3 text-sm font-medium break-keep"
          >
            {callingName(child.nickname)}가 지금 무엇을 먹는지 알려 주세요{" "}
            <span className="font-bold text-coral-dark">고르기 ›</span>
          </Link>
        )
      }
    />
    {/* 바로가기 ⑥ "오늘 기록" (S26): 그날 모든 기록을 시간순으로 보고 고치거나 지운다 */}
    <Link
      href={`/today?child=${child.id}`}
      className="flex min-h-12 items-center gap-3 rounded-card bg-card px-5 py-3 font-semibold shadow-card active:bg-soft"
    >
      <ListChecks aria-hidden size={20} className="shrink-0 text-coral" />
      <span className="flex-1">오늘 기록 전체 보기</span>
      <ChevronRight aria-hidden size={18} className="text-muted" />
    </Link>
    <PreparedFoodsCard foods={foods} failed={foodsFailed} child={child} />
    <AnniversaryCard birthDate={child.birth_date} today={today} />
    {pattern}
    </>
  );
}

// 기념일 카드 (S58, Q44 · 11 3-4): 지난 기념일 중 가장 최근 것(오늘 포함)을 다음 기념일 전날까지.
// 첫 기념일(D+100) 전에는 카드 없음. ✕ · 앞날 세기("D-25") 없음
function AnniversaryCard({ birthDate, today }: { birthDate: string; today: string }) {
  const anniversary = latestAnniversary(birthDate, today);
  if (!anniversary) return null;
  return (
    <section className="flex items-center gap-4 rounded-card bg-card p-5 shadow-card">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-coral-soft">
        <Cake aria-hidden size={24} className="text-coral" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="text-sm font-semibold text-muted">기념일</h2>
        <p className="text-lg font-bold break-keep">{anniversary.text}</p>
      </div>
    </section>
  );
}

type FoodRow = { id: string; name: string; count: number; made_on: string };

// 홈 준비된 이유식 카드 (S14 읽기 · S43 [먹였어요], 11 3-3). 줄마다 이름 · 남은 N개 · 만든 날 · [먹였어요].
// 0개는 회색 "다 먹었어요"(오늘 0이 된 것만). 보관 기한 경고 없음 (Q7)
// "지금 먹는 것"에 이유식이 없는 아이는 목록 대신 한 줄. 아직 고르지 않은 아이는 목록을 보여 준다 [가정]
function PreparedFoodsCard({
  foods,
  failed,
  child,
}: {
  foods: FoodRow[];
  /** 목록을 읽지 못했는지 (S71) */
  failed: boolean;
  child: HomeChild | null;
}) {
  const eatsSolids = !child?.eats || child.eats.length === 0 || child.eats.includes("solids");
  return (
    <section className="flex flex-col gap-3 rounded-card bg-card p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CookingPot aria-hidden size={22} className="text-coral" />
          준비된 이유식
        </h2>
        <Link
          href="/foods"
          className="-mr-2 flex min-h-11 items-center px-2 text-sm font-semibold text-muted active:text-ink"
        >
          전체 보기
          <ChevronRight aria-hidden size={18} />
        </Link>
      </div>

      {!eatsSolids ? (
        <p className="py-2 text-muted break-keep">이유식을 시작하면 여기에 보여요</p>
      ) : failed ? (
        <p className="py-2 text-muted">불러오지 못했어요</p>
      ) : foods.length === 0 ? (
        <p className="py-2 text-muted">아직 준비된 이유식이 없어요</p>
      ) : (
        <ul className="flex flex-col">
          {foods.map((food) => (
            <li
              key={food.id}
              className="flex min-h-14 items-center gap-3 border-t border-line py-2 first:border-t-0"
            >
              <span className={`flex min-w-0 flex-1 flex-col ${food.count === 0 ? "text-faint" : ""}`}>
                <span className="truncate text-lg font-bold">{food.name}</span>
                <span className={`text-sm ${food.count === 0 ? "" : "text-muted"}`}>
                  {madeOnText(food.made_on)} 만듦
                </span>
              </span>
              <span
                className={`shrink-0 text-lg font-bold tabular-nums ${food.count === 0 ? "text-faint" : ""}`}
              >
                남은 {food.count}개
              </span>
              {child && <FedButton childId={child.id} foodId={food.id} done={food.count === 0} />}
            </li>
          ))}
        </ul>
      )}

      {/* 아래 링크: 냉장고(S9) · 만든 이유식 남기기(S12). 오늘의 추천은 S11 전까지 숨김 */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          href="/ingredients"
          className="flex min-h-12 items-center justify-center gap-1 rounded-field bg-soft text-sm font-semibold active:bg-line"
        >
          <Refrigerator aria-hidden size={18} className="text-coral" />
          냉장고
          <ChevronRight aria-hidden size={16} className="text-muted" />
        </Link>
        <Link
          href="/foods/new"
          className="flex min-h-12 items-center justify-center gap-1 rounded-field bg-soft text-sm font-semibold active:bg-line"
        >
          <Plus aria-hidden size={18} className="text-coral" />
          만든 이유식
        </Link>
      </div>
    </section>
  );
}
