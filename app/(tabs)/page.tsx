import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { allergyText } from "@/lib/allergens";
import { daysTogether, shortAgeText } from "@/lib/age";
import { todayInKorea } from "@/lib/korea-date";
import { callingName, withAnd } from "@/lib/names";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";
import { Card, Loading, Page, buttonClass } from "@/components/ui";
import { LogoutButton } from "@/app/logout-button";
import { SavedToast } from "@/app/saved-toast";
import { ChildHome } from "./child-picker";
import { PhotoBox } from "@/app/children/photo-picker";
import { childPhotoUrl } from "@/lib/child-photo";

// 첫 화면 (S35, docs/08 2-1). 맨 위: 아이 이름 버튼 → 아이 선택 시트, 인사 문장·D+, 사진 상자(S36)
// 그 아래: 지금 고른 아이 한 명의 내용(S3). 진행 중·마지막 기록은 S14에서 더한다.
export default function Home() {
  return (
    <Page withTabs>
      <Suspense fallback={<Loading />}>
        <HomeContent />
      </Suspense>
      <LogoutButton />
      <SavedToast />
    </Page>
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
      .select("id, nickname, birth_date, allergy_status, allergies, allergy_other, eats, photo_path")
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("created_at"),
    cookies(),
  ]);

  if (!children || children.length === 0) {
    return (
      <Card className="mt-6">
        <p className="text-lg font-semibold">아직 아이가 없어요</p>
        <p className="text-sm text-muted">아이를 추가하면 여기에서 기록을 볼 수 있어요.</p>
        <Link href="/children/new" className={buttonClass.primary}>
          <Plus aria-hidden size={22} className="mr-1" />
          아이 추가
        </Link>
      </Card>
    );
  }

  // 이 기기에서 마지막으로 고른 아이. 없거나 지워졌으면 먼저 추가한 아이
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child = children.find((c) => c.id === savedId) ?? children[0];

  const today = todayInKorea();

  return (
    <ChildHome
      childList={children.map((c) => ({
        id: c.id,
        nickname: c.nickname,
        age: shortAgeText(c.birth_date, today),
        photoUrl: childPhotoUrl(c),
      }))}
      selectedId={child.id}
      panels={Object.fromEntries(
        children.map((c) => [c.id, <ChildPanel key={c.id} child={c} today={today} />]),
      )}
    />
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

// 아이 한 명의 첫 화면 내용: 인사 문장·D+, 사진 상자, 아이 카드
function ChildPanel({ child, today }: { child: HomeChild; today: string }) {
  const age = shortAgeText(child.birth_date, today);
  const dDay = daysTogether(child.birth_date, today);
  const allergies = allergyText(child);

  return (
    <>
      {/* 인사 문장: 지난 사실만 (지킬 것 3) */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-[1.75rem] leading-snug font-bold tracking-tight break-keep">
            {withAnd(child.nickname)} 함께한 지
            <br />
            {age ?? "0일"} 되었어요
          </h1>
          {dDay && <p className="text-base font-medium text-muted">D+{dDay}</p>}
        </div>
        {/* 아이 사진 상자 (S36) */}
        <PhotoBox childId={child.id} nickname={child.nickname} photoUrl={childPhotoUrl(child)} />
      </header>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-xl font-bold break-keep">{child.nickname}</h2>
            {allergies && (
              <p className="text-sm text-muted break-keep">알레르기: {allergies}</p>
            )}
          </div>
          <Link
            href={`/children/${child.id}/edit`}
            className={`${buttonClass.small} shrink-0 gap-1`}
          >
            <Pencil aria-hidden size={16} />
            고치기
          </Link>
        </div>
        {/* Q25: 지금 먹는 것이 비어 있는 아이는 여기서 한 번 묻는다. 고르면 사라진다. 푸시 없음 */}
        {(!child.eats || child.eats.length === 0) && (
          <Link
            href={`/children/${child.id}/edit`}
            className="rounded-field bg-coral-soft px-4 py-3 text-sm font-medium break-keep"
          >
            {callingName(child.nickname)}가 지금 무엇을 먹는지 알려 주세요{" "}
            <span className="font-bold text-coral-dark">고르기 ›</span>
          </Link>
        )}
      </Card>
    </>
  );
}
