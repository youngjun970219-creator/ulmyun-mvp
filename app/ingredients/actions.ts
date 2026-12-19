"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import {
  INGREDIENT_NAME_MAX,
  INGREDIENT_QUANTITY_MAX,
  INGREDIENT_UNIT_MAX,
  isStorage,
  quantityText,
} from "@/lib/ingredients";

export type IngredientFormState =
  | { status: "idle" }
  | { status: "saved"; message: string; at: number; name: string; id: string }
  | { status: "error"; message: string };

const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";

// 어디서 담았는지 (S9b 이벤트): 검색 · 자주 넣은 재료 · 그대로 담기
const ADD_SOURCES = ["search", "frequent", "typed"] as const;

// 재료 넣기 (S9 → S9b 담기 화면). 이름·단위가 같으면 DB 함수가 새 줄 대신 수량을 더하고 넣은 횟수를 1 늘린다 (Q37). 알림 없음 (Q8)
export async function addIngredient(
  _prev: IngredientFormState,
  formData: FormData,
): Promise<IngredientFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const name = String(formData.get("name") ?? "").trim();
  const unit = String(formData.get("unit") ?? "").trim();
  const quantity = Number(String(formData.get("quantity") ?? "").trim());
  const rawSource = String(formData.get("source") ?? "");
  const source = (ADD_SOURCES as readonly string[]).includes(rawSource)
    ? rawSource
    : "typed";

  if (name.length < 1 || name.length > INGREDIENT_NAME_MAX) {
    return {
      status: "error",
      message: `재료 이름은 1~${INGREDIENT_NAME_MAX}자로 적어 주세요.`,
    };
  }
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > INGREDIENT_QUANTITY_MAX
  ) {
    return { status: "error", message: "수량은 0보다 큰 숫자로 적어 주세요." };
  }
  if (unit.length < 1 || unit.length > INGREDIENT_UNIT_MAX) {
    return { status: "error", message: "단위를 골라 주세요. (예: 개, g, 팩)" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("add_ingredient", {
      p_name: name,
      p_quantity: Math.round(quantity * 100) / 100,
      p_unit: unit,
    })
    .single<{ id: string; quantity: number; merged: boolean }>();
  if (error || !data) return { status: "error", message: SAVE_FAILED };

  // 테스트 숫자. 기록이 실패해도 재료는 그대로 둔다
  await supabase.rpc("log_event", {
    event_name: "ingredient_added",
    event_props: { merged: data.merged, source },
  });

  refresh();
  return {
    status: "saved",
    message: data.merged
      ? `${name} 더 담았어요 · 지금 ${quantityText(data.quantity)}${unit}`
      : `${name} ${quantityText(data.quantity)}${unit} 담았어요`,
    at: Date.now(),
    name,
    id: data.id,
  };
}

// [−] [+] (S9). 0 아래로 내려가지 않는다 (DB 함수에서 막는다)
export async function changeIngredientQuantity(formData: FormData) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const id = String(formData.get("id") ?? "");
  const delta = Number(formData.get("delta"));
  if (!id || (delta !== 1 && delta !== -1)) return;

  const supabase = await createClient();
  await supabase.rpc("change_ingredient_quantity", {
    p_id: id,
    p_delta: delta,
  });
  refresh();
}

// 위치 바꾸기 (S9a): 냉장 · 냉동 · 실온
export async function setIngredientStorage(formData: FormData) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const id = String(formData.get("id") ?? "");
  const storage = formData.get("storage");
  if (!id || !isStorage(storage)) return;

  const supabase = await createClient();
  await supabase.rpc("set_ingredient_storage", { p_id: id, p_storage: storage });
  refresh();
}

export type ExpiryFormState =
  | { status: "idle" }
  | { status: "error"; message: string };

// 기한 적기 · 지우기 (S9a). 사람이 적은 날짜만 저장한다. 앱이 기한을 정하지 않는다 (Q7 12/15)
export async function setIngredientExpiry(
  _prev: ExpiryFormState,
  formData: FormData,
): Promise<ExpiryFormState> {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const id = String(formData.get("id") ?? "");
  const clear = formData.get("clear") === "1";
  const date = String(formData.get("expires_on") ?? "").trim();
  if (!id) return { status: "error", message: SAVE_FAILED };
  if (!clear && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { status: "error", message: "날짜를 골라 주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_ingredient_expiry", {
    p_id: id,
    p_expires_on: clear ? null : date,
  });
  if (error) {
    return {
      status: "error",
      message: error.code === "22008" ? "날짜를 다시 골라 주세요." : SAVE_FAILED,
    };
  }

  await supabase.rpc("log_event", {
    event_name: "ingredient_expiry_set",
    event_props: { cleared: clear },
  });
  refresh();
  return { status: "idle" };
}

// 재료 지우기 (S9a): 화면에서 숨긴다(deleted_at)
export async function deleteIngredient(formData: FormData) {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const supabase = await createClient();
  await supabase.rpc("delete_ingredient", { p_id: id });
  refresh();
}
