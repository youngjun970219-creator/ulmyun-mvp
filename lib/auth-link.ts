import "server-only";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// 메일 링크를 누른 뒤 돌아갈 곳을 잠깐 적어 두는 쿠키.
// Supabase 허용 주소(…/auth/callback)를 바꾸지 않으려고 주소 대신 쿠키에 둔다.
// 메일 링크는 요청한 브라우저에서 열어야 하므로(PKCE) 같은 브라우저에 남아 있다.
export const NEXT_COOKIE = "auth_next";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 메일 링크를 누른 뒤 돌아갈 곳. 이 앱 안의 주소만 허용한다(다른 사이트로 보내지 않게)
export function safeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/";
  }
  return next;
}

// 이메일 로그인 링크 보내기 (S1 로그인, S5 초대받은 사람 — decisions Q2)
export async function sendMagicLink(
  rawEmail: string,
  nextPath = "/",
): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  const email = rawEmail.trim();
  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, message: "이메일 주소를 다시 확인해 주세요." };
  }

  const headerList = await headers();
  const origin =
    headerList.get("origin") ??
    `${headerList.get("x-forwarded-proto") ?? "http"}://${headerList.get("host")}`;
  const next = safeNextPath(nextPath);
  const cookieStore = await cookies();
  if (next === "/") cookieStore.delete(NEXT_COOKIE);
  else cookieStore.set(NEXT_COOKIE, next, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 60 * 60 });

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
  });

  if (error) {
    return {
      ok: false,
      message:
        error.status === 429
          ? "메일을 너무 자주 보냈어요. 잠시 뒤에 다시 해 주세요."
          : "메일을 보내지 못했어요. 잠시 뒤에 다시 해 주세요.",
    };
  }
  return { ok: true, email };
}
