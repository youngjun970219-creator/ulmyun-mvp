import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { ChevronRight, CookingPot, Plus, Refrigerator } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { allergyText } from "@/lib/allergens";
import { daysTogether, shortAgeText } from "@/lib/age";
import { getChildrenStatus } from "@/lib/child-status";
import { todayInKorea } from "@/lib/korea-date";
import { callingName } from "@/lib/names";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { Card, Loading, Page, buttonClass } from "@/components/ui";
import { SavedToast } from "@/app/saved-toast";
import { ChildHome } from "./child-picker";
import { ChildCard } from "./child-card";
import { childPhotoUrl } from "@/lib/child-photo";
import { madeOnText } from "@/lib/prepared-foods";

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
  const [{ data: children }, { data: foods }, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select(
        "id, nickname, birth_date, allergy_status, allergies, allergy_other, eats, photo_path",
      )
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("created_at"),
    // 준비된 이유식 공용 목록 (S14, Q7): 0개는 빠진다
    supabase
      .from("prepared_foods")
      .select("id, name, count, made_on")
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .gt("count", 0)
      .order("made_on", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<FoodRow[]>(),
    cookies(),
  ]);

  // 테스트 숫자 (S14). 화면을 보낸 뒤에 남긴다. 로그인 정보는 위에서 만든 연결을 그대로 쓴다
  after(async () => {
    await supabase.rpc("log_event", {
      event_name: "home_opened",
      event_props: {
        children: children?.length ?? 0,
        foods: foods?.length ?? 0,
      },
    });
  });
  const foodCard = <PreparedFoodsCard foods={foods ?? []} />;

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
        {foodCard}
      </>
    );
  }

  // 이 기기에서 마지막으로 고른 아이. 없거나 지워졌으면 먼저 추가한 아이
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child = children.find((c) => c.id === savedId) ?? children[0];

  // 아이마다 상태를 미리 읽어 두고, 시트에서 바꾸면 화면이 바로 바뀐다 (S35 방식)
  const { statuses, now: serverNow } = await getChildrenStatus(
    member.household_id,
    children.map((c) => c.id),
  );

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
              serverNow={serverNow}
            />,
          ]),
        )}
      />
      {foodCard}
    </>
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
  serverNow,
}: {
  child: HomeChild;
  today: string;
  status: Parameters<typeof ChildCard>[0]["status"];
  serverNow: number;
}) {
  const age = shortAgeText(child.birth_date, today);
  const dDay = daysTogether(child.birth_date, today);

  return (
    <ChildCard
      childId={child.id}
      nickname={child.nickname}
      photoUrl={childPhotoUrl(child)}
      ageLine={[dDay && `D+${dDay}`, age].filter(Boolean).join(" · ")}
      allergies={allergyText(child)}
      status={status}
      serverNow={serverNow}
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
  );
}

type FoodRow = { id: string; name: string; count: number; made_on: string };

// 홈 준비된 이유식 카드 (S14 읽기, 11 3-3). 줄마다 이름 · 남은 N개 · 만든 날.
// [먹였어요] · "다 먹었어요" · 이유식 안 먹는 아이 안내는 S43에서 더한다. 보관 기한 경고 없음 (Q7)
function PreparedFoodsCard({ foods }: { foods: FoodRow[] }) {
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

      {foods.length === 0 ? (
        <p className="py-2 text-muted">아직 준비된 이유식이 없어요</p>
      ) : (
        <ul className="flex flex-col">
          {foods.map((food) => (
            <li
              key={food.id}
              className="flex min-h-14 items-center gap-3 border-t border-line py-2 first:border-t-0"
            >
              <span className="min-w-0 flex-1 truncate text-lg font-bold">
                {food.name}
              </span>
              <span className="shrink-0 text-sm text-muted">
                {madeOnText(food.made_on)} 만듦
              </span>
              <span className="shrink-0 text-lg font-bold tabular-nums">
                남은 {food.count}개
              </span>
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
