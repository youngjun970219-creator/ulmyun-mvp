import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 메일의 로그인 링크를 누르면 오는 곳. 링크의 code로 로그인시키고 쿠키에 저장한다.
// 12/10부터 로그인은 메일의 숫자 코드로 한다(lib/email-code.ts). 이 주소는 예전 메일 링크용으로만 남겨 둔다.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // 첫 화면(/)이 집이 있는지 보고, 없으면 /start로 보낸다 (S2).
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
