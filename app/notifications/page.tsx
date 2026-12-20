import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/household";
import { Loading, Page, PageTitle, TextLink } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { PUSH_KINDS, defaultOn } from "@/lib/push-kinds";
import { PushSettings } from "./push-settings";
import { KindPrefs } from "./kind-prefs";

// 알림 켜기 (S6) + 종류별 끄기 (S7). 설정 탭에서 들어온다 (S38)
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
  // 줄이 없으면 종류의 기본값(기록 알림은 켜짐, 재료 기한은 꺼짐)
  const supabase = await createClient();
  const { data: prefs } = await supabase.from("push_prefs").select("kind, enabled");
  const saved = new Map((prefs ?? []).map((p) => [p.kind, p.enabled as boolean]));
  const on = PUSH_KINDS.map((k) => k.kind).filter((kind) => saved.get(kind) ?? defaultOn(kind));
  return (
    <>
      <PushSettings publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      <KindPrefs on={on} />
    </>
  );
}
