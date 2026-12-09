import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { allergyText } from "@/lib/allergens";
import { callingName } from "@/lib/names";
import { LogoutButton } from "./logout-button";
import { SavedToast } from "./saved-toast";

// 첫 화면. 아이마다 섹션 하나 (S3). 섹션 안의 내용(마지막 먹이기 등)은 S14에서 채운다.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-4 p-6">
      <Suspense fallback={<p>불러오는 중…</p>}>
        <HomeContent />
      </Suspense>
      <LogoutButton />
      <SavedToast />
    </main>
  );
}

const addButton =
  "rounded bg-black px-4 py-3 text-center text-lg text-white dark:bg-white dark:text-black";

async function HomeContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const { data: children } = await supabase
    .from("children")
    .select("id, nickname, allergy_status, allergies, allergy_other, eats")
    .eq("household_id", member.household_id)
    .is("deleted_at", null)
    .order("created_at");

  return (
    <>
      <p className="flex justify-between gap-2 text-sm">
        <span>{member.display_name}의 집</span>
        <Link href="/household" className="underline">
          구성원·초대 링크
        </Link>
      </p>

      {!children || children.length === 0 ? (
        <section className="flex flex-col gap-3 rounded border p-4">
          <p className="text-lg">아직 아이가 없어요</p>
          <Link href="/children/new" className={addButton}>
            아이 추가
          </Link>
        </section>
      ) : (
        <>
          {children.map((child) => {
            const allergies = allergyText(child);
            return (
              <section key={child.id} className="flex flex-col gap-2 rounded border p-4">
                <p className="text-lg">
                  <span className="font-semibold">{child.nickname}</span>
                  {allergies && ` · 보호자가 알려 준 알레르기: ${allergies}`}
                </p>
                {/* Q25: 지금 먹는 것이 비어 있는 아이는 여기서 한 번 묻는다. 고르면 사라진다. 푸시 없음 */}
                {(!child.eats || child.eats.length === 0) && (
                  <p className="text-sm">
                    {callingName(child.nickname)}가 지금 무엇을 먹는지 알려 주세요{" "}
                    <Link href={`/children/${child.id}/edit`} className="underline">
                      고르기
                    </Link>
                  </p>
                )}
                <Link href={`/children/${child.id}/edit`} className="self-start text-sm underline">
                  고치기
                </Link>
              </section>
            );
          })}
          <Link href="/children/new" className={addButton}>
            아이 추가
          </Link>
        </>
      )}
    </>
  );
}
