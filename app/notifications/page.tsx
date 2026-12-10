import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { PushSettings } from "./push-settings";

// 알림 켜기 (S6). 설정 탭에서 들어온다 (S38)
export default function NotificationsPage() {
  return (
    <Page>
      <TextLink href="/household" className="-ml-2 self-start no-underline">
        ← 설정
      </TextLink>
      <PageTitle sub="같은 집 사람이 기록을 남기면 이 기기로 알려 드려요.">알림</PageTitle>
      <Suspense fallback={<Loading />}>
        <NotificationsContent />
      </Suspense>
    </Page>
  );
}

async function NotificationsContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");
  return <PushSettings publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />;
}
