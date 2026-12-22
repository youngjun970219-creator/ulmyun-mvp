import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";

// 서버(페이지, 서버 동작, 라우트)에서 쓰는 Supabase 연결.
// 로그인 정보는 쿠키에 들어 있고, 공개 키만 쓴다(비밀 키 없음).
export async function createClient() {
  const cookieStore = await cookies();
  // Supabase는 로그인 확인 중에 현재 시각(Date.now)을 읽는다.
  // partialPrefetching에서는 쿠키가 있는 채로 미리 그려 보기 때문에, 실제 요청까지 기다린다고 알려 준다.
  await connection();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 페이지(서버 컴포넌트)에서는 쿠키를 쓸 수 없다.
            // 로그인 유지(토큰 갱신)는 proxy.ts가 맡으므로 여기서는 무시한다.
          }
        },
      },
    },
  );
}

// 지금 로그인한 사람. 없으면 null.
export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  // 인터넷 문제로 확인하지 못한 것은 "로그인 안 함"이 아니다 (S71)
  if (!user && isAuthRetryableFetchError(error)) throw new Error("로그인 확인 실패");
  return user;
}
