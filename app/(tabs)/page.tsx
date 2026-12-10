import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember, getHouseholdOwnerName } from "@/lib/household";
import { allergyText } from "@/lib/allergens";
import { callingName } from "@/lib/names";
import { Card, Loading, Page, PageTitle, buttonClass } from "@/components/ui";
import { LogoutButton } from "@/app/logout-button";
import { SavedToast } from "@/app/saved-toast";

// 첫 화면. 아이마다 카드 하나 (S3). 맨 위 아이 이름 버튼·인사 문장은 S35, 인계 카드는 S14에서 채운다.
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
  const [{ data: children }, ownerName] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname, allergy_status, allergies, allergy_other, eats")
      .eq("household_id", member.household_id)
      .is("deleted_at", null)
      .order("created_at"),
    getHouseholdOwnerName(member.household_id),
  ]);

  return (
    <>
      <PageTitle>{ownerName ?? member.display_name}의 집</PageTitle>

      {!children || children.length === 0 ? (
        <Card>
          <p className="text-lg font-semibold">아직 아이가 없어요</p>
          <p className="text-sm text-muted">아이를 추가하면 여기에서 기록을 볼 수 있어요.</p>
          <Link href="/children/new" className={buttonClass.primary}>
            <Plus aria-hidden size={22} className="mr-1" />
            아이 추가
          </Link>
        </Card>
      ) : (
        <>
          {children.map((child) => {
            const allergies = allergyText(child);
            return (
              <Card key={child.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-xl font-bold break-keep">{child.nickname}</h2>
                    {allergies && (
                      <p className="text-sm text-muted break-keep">
                        알레르기: {allergies}
                      </p>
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
            );
          })}
          <Link href="/children/new" className={buttonClass.secondary}>
            <Plus aria-hidden size={22} className="mr-1" />
            아이 추가
          </Link>
        </>
      )}
    </>
  );
}
