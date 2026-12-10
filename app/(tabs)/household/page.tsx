import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember, getHouseholdOwnerName } from "@/lib/household";
import { Card, Loading, Page, PageTitle } from "@/components/ui";
import { InviteLink } from "./invite-link";

// 집 구성원과 초대 링크 (S4)
export default function HouseholdPage() {
  return (
    <Page withTabs>
      <Suspense fallback={<Loading />}>
        <HouseholdContent />
      </Suspense>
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

async function HouseholdContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const [{ data: household }, { data: members }, ownerName] = await Promise.all([
    supabase
      .from("households")
      .select("invite_token")
      .eq("id", member.household_id)
      .single(),
    supabase
      .from("members")
      .select("user_id, display_name, joined_at")
      .eq("household_id", member.household_id)
      .order("joined_at"),
    getHouseholdOwnerName(member.household_id),
  ]);

  // 링크 앞부분은 지금 열린 주소(로컬이면 localhost, 배포면 Vercel 주소)를 그대로 쓴다
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol =
    headerList.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const link = household ? `${protocol}://${host}/join/${household.invite_token}` : null;

  return (
    <>
      {/* 첫 화면 맨 위와 같은 이름: 집을 만든 사람 기준 */}
      <PageTitle sub="함께 아이를 돌보는 사람들이에요.">
        {ownerName ?? member.display_name}의 집
      </PageTitle>
      <Card title={`구성원 ${(members ?? []).length}명`}>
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
              <span className="text-sm text-muted">
                {joinedDate.format(new Date(m.joined_at))} 들어옴
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {/* 알림 켜기 (S6) */}
      <Link
        href="/notifications"
        className="flex min-h-16 items-center gap-3 rounded-card bg-card px-5 shadow-card active:bg-soft"
      >
        <Bell aria-hidden size={22} className="text-coral" />
        <span className="flex-1 text-lg font-bold">알림</span>
        <ChevronRight aria-hidden size={22} className="text-faint" />
      </Link>

      {link ? (
        <InviteLink link={link} />
      ) : (
        <p role="alert" className="text-danger">
          초대 링크를 불러오지 못했어요. 잠시 후 다시 열어 주세요.
        </p>
      )}
    </>
  );
}
