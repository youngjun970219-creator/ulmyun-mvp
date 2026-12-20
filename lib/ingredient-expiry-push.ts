import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyFromServer, type PushTarget } from "@/lib/push";

// 재료 기한 알림 (S9e, slices.md · docs/19 F)
// - 아침 크론이 부른다. 사람이 적은 기한이 "내일"인 재료를 집마다 묶어, "재료 기한"을 켠 사람에게 한 번 보낸다
// - 문구는 사실만: "적어 두신 기한이 내일이에요: 두부, 애호박". 버리세요 · 상했어요 같은 판단은 쓰지 않는다 (Q7 · Q33)
// - 같은 날 두 번 불려도 tag가 같아 기기에는 한 알림으로 겹친다

const MAX_NAMES = 5; // 5개까지 이름, 넘으면 "외 N개" [가정]

export function expiryMessage(names: string[]) {
  const shown = names.slice(0, MAX_NAMES).join(", ");
  const rest = names.length - MAX_NAMES;
  return `적어 두신 기한이 내일이에요: ${shown}${rest > 0 ? ` 외 ${rest}개` : ""}`;
}

type Row = PushTarget & { names: string[] };

// dueDay: 기한 날짜(한국 날짜 "YYYY-MM-DD"). 아침에 부를 때는 내일
export async function sendIngredientExpiryPush(dueDay: string) {
  const admin = createAdminClient();
  if (!admin) return { ok: false as const, reason: "no-admin" };

  const { data, error } = await admin.rpc("ingredient_expiry_targets", { p_day: dueDay });
  if (error) {
    console.error("[push] 재료 기한 대상 고르기 실패", error.message);
    return { ok: false as const, reason: "rpc" };
  }

  // 같은 문구(같은 집)끼리 묶어서 보낸다
  const groups = new Map<string, PushTarget[]>();
  for (const row of (data ?? []) as Row[]) {
    const body = expiryMessage(row.names);
    const list = groups.get(body) ?? [];
    list.push({ endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth });
    groups.set(body, list);
  }

  let sent = 0;
  for (const [body, targets] of groups) {
    sent += await notifyFromServer(targets, { body, url: "/ingredients", tag: `expiry-${dueDay}` });
  }
  return { ok: true as const, dueDay, households: groups.size, devices: sent };
}
