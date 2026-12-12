import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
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
  const [{ data: children }, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select(
        "id, nickname, birth_date, allergy_status, allergies, allergy_other, eats, photo_path",
      )
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("created_at"),
    cookies(),
  ]);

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
      {/* 준비된 이유식 입구 (S12, S9와 같은 방식): S43 준비된 이유식 카드가 생기면 카드로 바뀐다 */}
      <Link
        href="/foods"
        className="flex min-h-16 items-center gap-3 rounded-card bg-card px-5 shadow-card active:bg-soft"
      >
        <CookingPot aria-hidden size={24} className="text-coral" />
        <span className="flex-1 text-lg font-bold">준비된 이유식</span>
        <ChevronRight aria-hidden size={22} className="text-muted" />
      </Link>
      {/* 냉장고 입구 (S9, 12/13 사용자 결정): S43 준비된 이유식 카드가 생기면 그 안 "냉장고 ›"로 옮긴다 */}
      <Link
        href="/ingredients"
        className="flex min-h-16 items-center gap-3 rounded-card bg-card px-5 shadow-card active:bg-soft"
      >
        <Refrigerator aria-hidden size={24} className="text-coral" />
        <span className="flex-1 text-lg font-bold">냉장고</span>
        <ChevronRight aria-hidden size={22} className="text-muted" />
      </Link>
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
