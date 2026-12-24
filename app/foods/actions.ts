"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { todayInKorea } from "@/lib/korea-date";
import { withSubject } from "@/lib/names";
import { notifyHousehold } from "@/lib/push";
import { NOTIFY_FAILED, notifyText } from "@/lib/push-notice";
import { setToast } from "@/lib/toast";
import { FOOD_COUNT_MAX, FOOD_NAME_MAX } from "@/lib/prepared-foods";

export type FoodFormState =
  { status: "idle" } | { status: "error"; message: string };

const FUTURE_DATE =
  "아직 오지 않은 날짜예요. 만든 날짜를 한 번 더 확인해 주세요.";
const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";

// 만든 이유식 남기기 (S12). 저장하면 남긴 사람을 뺀 구성원에게 알림 (Q10). 보관 기한 경고 없음 (Q7)
export async function savePreparedFood(
  _prev: FoodFormState,
  formData: FormData,
): Promise<FoodFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const name = String(formData.get("name") ?? "").trim();
  const countText = String(formData.get("count") ?? "").trim();
  const count = Number(countText);
  const madeOn = String(formData.get("made_on") ?? "");

  if (name.length < 1 || name.length > FOOD_NAME_MAX) {
    return {
      status: "error",
      message: `이유식 이름은 1~${FOOD_NAME_MAX}자로 적어 주세요.`,
    };
  }
  if (!/^\d+$/.test(countText) || count < 1 || count > FOOD_COUNT_MAX) {
    return {
      status: "error",
      message: `개수는 1~${FOOD_COUNT_MAX} 사이 정수로 적어 주세요.`,
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(madeOn)) {
    return { status: "error", message: "만든 날짜를 골라 주세요." };
  }
  if (madeOn > todayInKorea()) return { status: "error", message: FUTURE_DATE };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prepared_foods")
    .insert({
      household_id: member.household_id,
      name,
      count,
      made_on: madeOn,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error?.code === "22008") return { status: "error", message: FUTURE_DATE };
  if (error || !data) return { status: "error", message: SAVE_FAILED };

  // 테스트 숫자. 기록이 실패해도 저장은 그대로 둔다
  await supabase.rpc("log_event", {
    event_name: "food_prepared",
    event_props: { food_id: data.id, count },
  });

  // 사실만 알린다 (지킬 것 3). 알림이 실패해도 저장은 그대로 둔다
  let notified = NOTIFY_FAILED;
  try {
    notified = await notifyHousehold(member.household_id, user.id, "food_prepared", {
      body: `${withSubject(member.display_name)} ${name} ${count}개를 만들어 뒀어요`,
      url: "/foods",
      tag: `food-${data.id}`,
    });
  } catch (e) {
    console.error("[push] 만든 이유식 알림 실패", e);
  }

  await setToast(`${name} ${count}개를 남겼어요`, notifyText(notified));
  redirect("/foods");
}

// [−] [+] (S12). 0 아래로 내려가지 않는다 (DB 함수에서 막는다). 알림 없음
export async function changePreparedFoodCount(formData: FormData) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const id = String(formData.get("id") ?? "");
  const delta = Number(formData.get("delta"));
  if (!id || (delta !== 1 && delta !== -1)) return;

  const supabase = await createClient();
  await supabase.rpc("change_prepared_food_count", {
    p_id: id,
    p_delta: delta,
  });
  refresh();
}
