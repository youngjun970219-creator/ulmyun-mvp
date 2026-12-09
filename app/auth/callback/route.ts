import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNextPath } from "@/lib/auth-link";

// 메일의 로그인 링크를 누르면 오는 곳. 링크의 code로 로그인시키고 쿠키에 저장한다.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  const next = safeNextPath(request.cookies.get(NEXT_COOKIE)?.value);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // 돌아갈 곳이 적혀 있으면 그곳으로(초대 링크로 들어오는 사람은 /join/…으로 돌아간다, S5).
      // 없으면 첫 화면(/)이 집이 있는지 보고, 없으면 /start로 보낸다 (S2).
      const response = NextResponse.redirect(new URL(next, request.url));
      response.cookies.delete(NEXT_COOKIE);
      return response;
    }
  }

  // 초대 링크에서 온 메일이면 초대 화면에서 다시 받게 한다
  if (next.startsWith("/join/")) {
    return NextResponse.redirect(new URL(`${next}?error=link`, request.url));
  }
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
