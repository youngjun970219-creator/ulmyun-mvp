import "server-only";
import { sendNotification, setVapidDetails, WebPushError, type PushSubscription } from "web-push";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PushKind } from "@/lib/push-kinds";
import { NOTIFY_FAILED, NOTIFY_NONE, type NotifyResult } from "@/lib/push-notice";

// 웹 푸시 보내기 (S6). 개인 키(VAPID_PRIVATE_KEY)는 서버에만 있다.
// 연락처(subject)에는 개인 이메일 대신 서비스 주소를 쓴다.
const SUBJECT = "https://ulmyun-mvp.vercel.app";

let configured = false;
function configure() {
  if (configured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  setVapidDetails(SUBJECT, publicKey, privateKey);
  configured = true;
  return true;
}

export type PushMessage = { body: string; url?: string; tag?: string };
export type PushTarget = { endpoint: string; p256dh: string; auth: string };

// 여러 구독에 보낸다. 없어진 구독(404·410)은 removeGone으로 지운다. 보낸 기기와 없어진 기기 주소를 돌려준다
async function deliver(
  targets: PushTarget[],
  message: PushMessage,
  removeGone: (endpoint: string) => PromiseLike<unknown>,
) {
  const sent = new Set<string>();
  const gone = new Set<string>();
  if (!configure() || targets.length === 0) return { sent, gone };
  const payload = JSON.stringify({ title: "울면출동", ...message });

  const results = await Promise.allSettled(
    targets.map((t) => {
      const subscription: PushSubscription = {
        endpoint: t.endpoint,
        keys: { p256dh: t.p256dh, auth: t.auth },
      };
      // 몇 시간 안에 못 받으면 버린다(지난 알림이 늦게 몰려오지 않게)
      return sendNotification(subscription, payload, { TTL: 60 * 60 * 6, urgency: "high" });
    }),
  );

  await Promise.all(
    results.map(async (result, i) => {
      if (result.status === "fulfilled") {
        sent.add(targets[i].endpoint);
        return;
      }
      const error = result.reason;
      if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
        gone.add(targets[i].endpoint);
        await removeGone(targets[i].endpoint);
      } else {
        console.error("[push] 보내기 실패", error instanceof WebPushError ? error.statusCode : error);
      }
    }),
  );
  return { sent, gone };
}

// 보낸 수만 필요할 때
async function sendAll(...args: Parameters<typeof deliver>) {
  return (await deliver(...args)).sent.size;
}

// 공통 함수: 지금 로그인한 사람(기록을 남긴 사람)을 뺀 같은 집 구성원 모두에게 보낸다 (Q10)
// 뒤 슬라이스(기록 저장)가 쓴다. 알림이 실패해도 기록 저장은 그대로 둔다.
// householdId·exceptUserId는 호출하는 쪽 확인용이고, 실제 대상은 DB 함수가 로그인한 사람 기준으로 고른다
// kind (S7): 그 종류를 끈 사람은 DB 함수가 뺀다
// 돌려주는 것 (S73): 누구에게 보냈고, 누가 알림을 안 켰는지. 저장한 사람에게 보여 준다
export async function notifyHousehold(
  householdId: string,
  exceptUserId: string,
  kind: PushKind,
  message: PushMessage,
): Promise<NotifyResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== exceptUserId) return NOTIFY_NONE;
  const { data: member } = await supabase
    .from("members")
    .select("household_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (member?.household_id !== householdId) return NOTIFY_NONE;

  const [{ data: targets, error }, { data: people }] = await Promise.all([
    supabase.rpc("household_push_targets", { p_kind: kind }),
    supabase.rpc("household_push_status", { p_kind: kind }),
  ]);
  if (error) return NOTIFY_FAILED;
  const { sent, gone } = await deliver(targets ?? [], message, (endpoint) =>
    supabase.rpc("remove_push_subscription", { p_endpoint: endpoint }),
  );

  const result: NotifyResult = { sent: [], off: [], failed: [] };
  for (const person of (people ?? []) as { user_id: string; display_name: string; endpoints: string[] }[]) {
    if (person.user_id === user.id) continue;
    // 없어진 구독(앱을 지웠거나 알림을 끈 기기)은 알림을 켜지 않은 것으로 본다
    const alive = person.endpoints.filter((e) => !gone.has(e));
    if (alive.length === 0) result.off.push(person.display_name);
    else if (alive.some((e) => sent.has(e))) result.sent.push(person.display_name);
    else result.failed.push(person.display_name);
  }
  return result;
}

// 나에게 보내기: 내 모든 기기 구독
export async function notifyMe(message: PushMessage) {
  const supabase = await createClient();
  const { data: targets } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth");
  return sendAll(targets ?? [], message, (endpoint) =>
    supabase.rpc("remove_push_subscription", { p_endpoint: endpoint }),
  );
}

// 서버가 혼자 보내기 (S9e 아침 재료 기한 알림처럼 기록한 사람이 없을 때, 12/20 사용자 결정)
// - 받는 기기는 부르는 쪽이 서버 전용 DB 함수로 고른다(알림을 켠 사람만)
// - 비밀 키 연결은 server-only. 없어진 구독도 비밀 키로 지운다
export async function notifyFromServer(targets: PushTarget[], message: PushMessage) {
  const admin = createAdminClient();
  if (!admin) return 0;
  return sendAll(targets, message, (endpoint) =>
    admin.from("push_subscriptions").delete().eq("endpoint", endpoint),
  );
}
