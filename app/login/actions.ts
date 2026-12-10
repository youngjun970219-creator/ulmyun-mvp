"use server";

import { handleEmailCode, type EmailCodeState } from "@/lib/email-code";

// 이메일 숫자 코드로 로그인 (decisions Q2, 12/10 링크 → 코드)
export async function loginWithEmailCode(
  _prev: EmailCodeState,
  formData: FormData,
): Promise<EmailCodeState> {
  // 집이 있으면 첫 화면, 없으면 집 만들기(S2)로 바로 간다
  return handleEmailCode(formData, async ({ householdId }) => (householdId ? "/" : "/start"));
}
