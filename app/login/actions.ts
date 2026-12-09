"use server";

import { sendMagicLink } from "@/lib/auth-link";

export type LoginState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

// 이메일로 로그인 링크를 보낸다 (decisions Q2: 집을 만드는 사람은 이메일 로그인)
export async function sendLoginLink(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const result = await sendMagicLink(String(formData.get("email") ?? ""));
  if (!result.ok) return { status: "error", message: result.message };
  return { status: "sent", email: result.email };
}
