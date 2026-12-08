import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 메일의 로그인 링크를 누르면 오는 곳. 링크의 code로 로그인시키고 쿠키에 저장한다.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // 집이 있는지 확인하는 일은 S2에서 더한다. 지금은 모두 /start로 보낸다.
      return NextResponse.redirect(new URL("/start", request.url));
    }
  }

  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
