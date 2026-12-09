"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StartState } from "@/app/start/actions";
import { INVALID_LINK, OTHER_HOUSEHOLD } from "./messages";

const JOIN_FAILED = "들어가지 못했어요. 잠시 뒤 다시 해 주세요.";

// 초대 링크로 들어오기 (S5). 페이지에서 token을 묶어(bind) 넘긴다.
// 로그인하지 않은 사람은 익명 로그인을 먼저 한다(Q2: 이메일·비밀번호 없음).
export async function joinHousehold(
  token: string,
  _prev: StartState,
  formData: FormData,
): Promise<StartState> {
  if (formData.get("consent") !== "on") {
    return { status: "error", message: "필수 동의에 체크해 주세요." };
  }

  const displayName = String(formData.get("display_name") ?? "").trim();
  if (displayName.length < 1 || displayName.length > 20) {
    return { status: "error", message: "표시 이름을 1~20자로 넣어 주세요." };
  }

  const healthConsent = formData.get("health") === "on";
  const supabase = await createClient();

  // 익명 계정을 만들기 전에 링크부터 확인한다(틀린 링크로 빈 계정이 생기지 않게)
  const { data: ownerName } = await supabase.rpc("invite_info", { p_token: token });
  if (!ownerName) return { status: "error", message: INVALID_LINK };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return { status: "error", message: JOIN_FAILED };
  }

  const { error } = await supabase.rpc("join_household", {
    p_token: token,
    p_display_name: displayName,
    p_health_consent: healthConsent,
  });
  if (error) {
    if (error.code === "P0002") return { status: "error", message: INVALID_LINK };
    if (error.code === "23505") return { status: "error", message: OTHER_HOUSEHOLD };
    return { status: "error", message: JOIN_FAILED };
  }

  revalidatePath("/", "layout");
  redirect("/");
}
