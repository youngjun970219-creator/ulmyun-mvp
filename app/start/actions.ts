"use server";

import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export type StartState =
  | { status: "idle" }
  | { status: "error"; message: string };

// 동의하고 이름을 넣으면 집을 만든다. 집 + 첫 구성원 + 초대 토큰 + household_created 이벤트는
// DB 함수 create_household가 한 번에 처리한다.
export async function createHousehold(
  _prev: StartState,
  formData: FormData,
): Promise<StartState> {
  // 서버 동작에서도 로그인을 다시 확인한다
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (formData.get("consent") !== "on") {
    return { status: "error", message: "필수 동의에 체크해 주세요." };
  }

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (displayName.length < 1 || displayName.length > 20) {
    return { status: "error", message: "표시 이름을 1~20자로 넣어 주세요." };
  }

  const healthConsent = formData.get("health") === "on";

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", {
    p_display_name: displayName,
    p_health_consent: healthConsent,
  });

  // 23505 = 이미 집이 있는 사람. 첫 화면으로 보낸다
  if (error && error.code !== "23505") {
    return {
      status: "error",
      message: "집을 만들지 못했어요. 잠시 뒤 다시 해 주세요.",
    };
  }

  redirect("/");
}
