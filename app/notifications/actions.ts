"use server";

import { getCurrentMember } from "@/lib/household";
import { createClient } from "@/lib/supabase/server";
import { notifyMe } from "@/lib/push";

type SubscriptionJson = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

// 이 기기의 알림 구독을 저장한다 (S6)
// isNew: 이 기기에서 방금 알림을 켰을 때만 push_enabled를 남긴다(화면을 열 때마다 다시 저장하므로)
export async function savePushSubscription(sub: SubscriptionJson, userAgent: string, isNew: boolean) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false };

  const endpoint = sub.endpoint ?? "";
  const p256dh = sub.keys?.p256dh ?? "";
  const auth = sub.keys?.auth ?? "";
  if (!endpoint.startsWith("https://") || !p256dh || !auth) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: p256dh,
    p_auth: auth,
    p_user_agent: userAgent.slice(0, 300),
  });
  if (error) return { ok: false };

  if (isNew) await supabase.rpc("log_event", { event_name: "push_enabled", event_props: {} });
  return { ok: true };
}

// 나에게 시험 알림 보내기
export async function sendTestPush() {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false, sent: 0 };
  const sent = await notifyMe({ body: "시험 알림이에요", url: "/notifications", tag: "test" });
  return { ok: sent > 0, sent };
}
