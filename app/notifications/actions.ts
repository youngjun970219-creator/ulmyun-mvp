"use server";

import { getCurrentMember } from "@/lib/household";
import { createClient } from "@/lib/supabase/server";
import { notifyMe } from "@/lib/push";
import { isPushKind } from "@/lib/push-kinds";

type SubscriptionJson = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};

// 이 기기의 알림 구독을 저장한다 (S6)
// turnedOnFrom: 방금 알림을 켠 화면(설정 · 홈 카드 S72). 그때만 push_enabled를 남긴다. 화면을 열어 다시 맞추는 것은 null
export async function savePushSubscription(
  sub: SubscriptionJson,
  userAgent: string,
  turnedOnFrom: "settings" | "home" | null,
) {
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

  if (turnedOnFrom === "settings" || turnedOnFrom === "home") {
    await supabase.rpc("log_event", { event_name: "push_enabled", event_props: { from: turnedOnFrom } });
  }
  return { ok: true };
}

// 나에게 시험 알림 보내기
export async function sendTestPush() {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false, sent: 0 };
  const sent = await notifyMe({ body: "시험 알림이에요", url: "/notifications", tag: "test" });
  return { ok: sent > 0, sent };
}

// 이 기기 알림 끄기 (S6 고침, 12/13 사용자 결정): 이 기기 구독을 서버에서 지운다. 종류별 끄기는 S7
export async function removePushSubscription(endpoint: string) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false };
  if (!endpoint.startsWith("https://")) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_push_subscription", { p_endpoint: endpoint });
  if (error) return { ok: false };

  await supabase.rpc("log_event", { event_name: "push_disabled", event_props: {} });
  return { ok: true };
}

// 알림 종류 켜기/끄기 (S7). 내 설정만 바꾼다(RLS). 끈 사람 수를 세려고 push_pref_changed를 남긴다
export async function setPushPref(kind: string, enabled: boolean) {
  const { user, member } = await getCurrentMember();
  if (!user || !member) return { ok: false };
  if (!isPushKind(kind) || typeof enabled !== "boolean") return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase
    .from("push_prefs")
    .upsert(
      { user_id: user.id, kind, enabled, updated_at: new Date().toISOString() },
      { onConflict: "user_id,kind" },
    );
  if (error) return { ok: false };

  await supabase.rpc("log_event", { event_name: "push_pref_changed", event_props: { kind, enabled } });
  return { ok: true };
}
