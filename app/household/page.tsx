import Link from "next/link";
import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { InviteLink } from "./invite-link";

// 집 구성원과 초대 링크 (S4)
export default function HouseholdPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <Link href="/" className="self-start text-sm underline">
        ← 첫 화면
      </Link>
      <Suspense fallback={<p>불러오는 중…</p>}>
        <HouseholdContent />
      </Suspense>
    </main>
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
  const [{ data: household }, { data: members }] = await Promise.all([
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
  ]);

  // 링크 앞부분은 지금 열린 주소(로컬이면 localhost, 배포면 Vercel 주소)를 그대로 쓴다
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol =
    headerList.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const link = household ? `${protocol}://${host}/join/${household.invite_token}` : null;

  return (
    <>
      {/* 첫 화면 맨 위("엄마의 집")와 같은 이름 */}
      <h1 className="text-2xl font-semibold">{member.display_name}의 집</h1>
      <section className="flex flex-col gap-2 rounded border p-4">
        <h2 className="text-lg font-semibold">구성원</h2>
        <ul className="flex flex-col gap-1">
          {(members ?? []).map((m) => (
            <li key={m.user_id} className="flex justify-between gap-2">
              <span>
                {m.display_name}
                {m.user_id === user.id && " (나)"}
              </span>
              <span className="text-sm text-gray-500">
                {joinedDate.format(new Date(m.joined_at))} 들어옴
              </span>
            </li>
          ))}
        </ul>
      </section>

      {link ? (
        <InviteLink link={link} />
      ) : (
        <p role="alert">초대 링크를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>
      )}
    </>
  );
}
