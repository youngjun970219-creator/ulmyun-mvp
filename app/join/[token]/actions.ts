"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sendMagicLink } from "@/lib/auth-link";
import type { StartState } from "@/app/start/actions";
import { INVALID_LINK, OTHER_HOUSEHOLD } from "./messages";

const JOIN_FAILED = "들어가지 못했어요. 잠시 뒤 다시 해 주세요.";
const EMAIL_FIRST = "먼저 이메일로 본인 확인을 해 주세요. 화면을 새로 고치면 이메일 칸이 나와요.";

export type JoinEmailState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

// 1단계: 이메일로 본인 확인 (12/9 Q2 변경). 메일 링크를 누르면 이 초대 화면으로 돌아온다
export async function sendJoinLink(
  token: string,
  _prev: JoinEmailState,
  formData: FormData,
): Promise<JoinEmailState> {
  const supabase = await createClient();
  const { data: ownerName } = await supabase.rpc("invite_info", { p_token: token });
  if (!ownerName) return { status: "error", message: INVALID_LINK };

  const result = await sendMagicLink(String(formData.get("email") ?? ""), `/join/${token}`);
  if (!result.ok) return { status: "error", message: result.message };
  return { status: "sent", email: result.email };
}

// 2단계: 동의하고 이름을 넣어 들어가기 (S5). 페이지에서 token을 묶어(bind) 넘긴다.
// 이메일로 로그인한 사람만 들어온다(12/9 Q2: 익명 로그인 쓰지 않음).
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

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) {
    return { status: "error", message: EMAIL_FIRST };
  }

  const { error } = await supabase.rpc("join_household", {
    p_token: token,
    p_display_name: displayName,
    p_health_consent: healthConsent,
  });
  if (error) {
    if (error.code === "P0002") return { status: "error", message: INVALID_LINK };
    if (error.code === "23505") return { status: "error", message: OTHER_HOUSEHOLD };
    if (error.code === "42501") return { status: "error", message: EMAIL_FIRST };
    return { status: "error", message: JOIN_FAILED };
  }

  revalidatePath("/", "layout");
  redirect("/");
}
