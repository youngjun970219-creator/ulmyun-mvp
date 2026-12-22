import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";

// 로그인 없이 열 수 있는 주소 (slices.md S1 권한)
// /api/cron: Vercel Cron이 부른다. 로그인 대신 CRON_SECRET으로 막는다 (S30)
const PUBLIC_PATHS = ["/login", "/auth/callback", "/join", "/privacy", "/api/cron"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

// 모든 요청 앞에서 로그인을 확인하고, 로그인 유지(토큰 갱신) 쿠키를 다시 써 준다.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // 응답을 만들기 전에 먼저 불러야 토큰 갱신이 쿠키에 반영된다.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // 인터넷 문제로 확인하지 못했으면 로그인 화면으로 보내지 않는다. 화면이 다시 확인하고 "불러오지 못했어요"를 보여 준다 (S71)
  if (!user && isAuthRetryableFetchError(error)) return response;

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/start";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // 정적 파일·이미지·아이콘은 건너뛴다
    // 서비스 워커·웹 앱 정보 파일도 로그인 없이 받아야 한다 (S6)
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
