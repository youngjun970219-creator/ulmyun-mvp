import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Bell, ChevronRight, FileText, Plus } from "lucide-react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember, getHouseholdOwnerName } from "@/lib/household";
import { shortAgeText } from "@/lib/age";
import { childOrderName } from "@/lib/child-order";
import { childPhotoUrl } from "@/lib/child-photo";
import { todayInKorea } from "@/lib/korea-date";
import { Card, Loading, Page, PageTitle } from "@/components/ui";
import { ChildAvatar } from "@/app/children/child-avatar";
import { LogoutButton } from "@/app/logout-button";
import { SavedToast } from "@/app/saved-toast";
import { InviteLink } from "./invite-link";
import { LetterSetting } from "./letter-setting";
import { PhotoSetting } from "./photo-setting";

// 설정 (S38, Q30, docs/08 7-1): 아이 → 우리 집 구성원·초대 링크(S4) → 앱 설정 → 로그아웃
// 주소는 /household 그대로 [제안]. 하단 탭 이름은 "설정"(S39)
export default function SettingsPage() {
  return (
    <Page withTabs>
      <PageTitle>설정</PageTitle>
      <Suspense fallback={<Loading />}>
        <SettingsContent />
      </Suspense>
      <LogoutButton />
      <SavedToast />
    </Page>
  );
}

// 들어온 날을 한국 날짜로: "2026년 12월 9일"
const joinedDate = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "long",
  day: "numeric",
});

async function SettingsContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [{ data: household }, { data: members }, { data: children }, ownerName, { data: pushPeople }] =
    await Promise.all([
      supabase
        .from("households")
        .select("invite_token, letter_enabled")
        .eq("id", member.household_id)
        .single(),
      supabase
        .from("members")
        .select("user_id, display_name, joined_at, photo_ai_consent_at, receipt_ai_consent_at")
        .eq("household_id", member.household_id)
        .order("joined_at"),
      // 첫 화면과 같은 아이 목록 (S38 서버: 새 기능 없음)
      supabase
        .from("children")
        .select("id, nickname, birth_date, photo_path")
        .eq("household_id", member.household_id)
        .is("deleted_at", null)
        .order("sort_order")
        .order("created_at"),
      getHouseholdOwnerName(member.household_id),
      // 구성원마다 알림 받는 기기가 있는지 (S73). 읽지 못하면 켜짐 · 꺼짐을 적지 않는다
      supabase.rpc("household_push_status"),
    ]);
  const pushOn = new Map(
    ((pushPeople ?? []) as { user_id: string; endpoints: string[] }[]).map((p) => [p.user_id, p.endpoints.length > 0]),
  );
  const today = todayInKorea();

  // 링크 앞부분은 지금 열린 주소(로컬이면 localhost, 배포면 Vercel 주소)를 그대로 쓴다
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol =
    headerList.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const link = household ? `${protocol}://${host}/join/${household.invite_token}` : null;

  return (
    <>
      {/* 아이: 누르면 고치기 화면, 저장하면 설정으로 돌아온다 */}
      <Card title="아이">
        <ul className="-mx-5 flex flex-col">
          {(children ?? []).map((c, i) => {
            const age = shortAgeText(c.birth_date, today);
            const orderName = childOrderName(i, children?.length ?? 0);
            return (
              <li key={c.id} className="border-t border-line first:border-t-0">
                <Link
                  href={`/children/${c.id}/edit?from=settings`}
                  className="flex min-h-16 items-center gap-3 px-5 py-2 active:bg-soft"
                >
                  <ChildAvatar size={44} photoUrl={childPhotoUrl(c)} />
                  <span className="min-w-0 flex-1 truncate text-lg font-semibold">
                    {c.nickname}
                    {age && <span className="font-normal text-muted"> · {age}</span>}
                  </span>
                  {orderName && (
                    <span className="shrink-0 rounded-full bg-soft px-3 py-1 text-sm text-muted">
                      {orderName}
                    </span>
                  )}
                  <ChevronRight aria-hidden size={22} className="text-faint" />
                </Link>
              </li>
            );
          })}
          <li className="border-t border-line first:border-t-0">
            <Link
              href="/children/new"
              className="flex min-h-16 items-center gap-3 px-5 font-semibold text-muted active:bg-soft"
            >
              <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-faint">
                <Plus aria-hidden size={22} />
              </span>
              아이 추가
            </Link>
          </li>
        </ul>
      </Card>

      {/* 집 이름은 첫 화면 맨 위와 같은 규칙: 집을 만든 사람 기준 */}
      <Card title={`${ownerName ?? member.display_name}의 집 · 구성원 ${(members ?? []).length}명`}>
        <p className="-mt-1 text-sm text-muted">함께 아이를 돌보는 사람들이에요.</p>
        <ul className="flex flex-col">
          {(members ?? []).map((m) => (
            <li
              key={m.user_id}
              className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0"
            >
              <span className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex size-10 items-center justify-center rounded-full bg-coral-soft font-bold text-coral-dark"
                >
                  {m.display_name.slice(0, 1)}
                </span>
                <span className="font-semibold">
                  {m.display_name}
                  {m.user_id === user.id && <span className="ml-1 text-sm text-muted">(나)</span>}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm text-muted">
                {joinedDate.format(new Date(m.joined_at))} 들어옴
                {pushOn.has(m.user_id) && (
                  <span className="block">알림 {pushOn.get(m.user_id) ? "켜짐" : "꺼짐"}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {link ? (
        <InviteLink link={link} />
      ) : (
        <p role="alert" className="text-danger">
          초대 링크를 불러오지 못했어요. 잠시 후 다시 열어 주세요.
        </p>
      )}

      {/* 앱 설정 */}
      <Card title="앱 설정">
        <ul className="-mx-5 flex flex-col">
          <SettingRow href="/notifications" icon={<Bell aria-hidden size={22} className="text-coral" />}>
            알림
          </SettingRow>
          <SettingRow href="/privacy" icon={<FileText aria-hidden size={22} className="text-coral" />}>
            개인정보처리방침
          </SettingRow>
          <LetterSetting initial={household?.letter_enabled === true} />
          <PhotoSetting
            initial={Boolean(
              (members ?? []).find((m) => m.user_id === user.id)?.photo_ai_consent_at,
            )}
          />
          <PhotoSetting
            kind="receipt"
            initial={Boolean(
              (members ?? []).find((m) => m.user_id === user.id)?.receipt_ai_consent_at,
            )}
          />
        </ul>
      </Card>
    </>
  );
}

function SettingRow({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link href={href} className="flex min-h-14 items-center gap-3 px-5 active:bg-soft">
        {icon}
        <span className="flex-1 text-lg font-semibold">{children}</span>
        <ChevronRight aria-hidden size={22} className="text-faint" />
      </Link>
    </li>
  );
}
