import "server-only";
import { createClient } from "@supabase/supabase-js";

// 서버 비밀 키로 여는 Supabase 연결 (S30 밤 편지 Batch, decisions.md Q51)
// - RLS를 건너뛰므로 서버 코드에서만 쓴다(server-only). 브라우저로 보내지 않는다
// - 키는 .env.local · Vercel 환경변수 SUPABASE_SECRET_KEY에만 둔다(코드 · GitHub에 쓰지 않음)
// - 쓰는 곳: 편지 Batch 보내기 · 받기(daily_feedback 쓰기). 읽을 때는 꼭 집 · 아이로 좁혀서 읽는다
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
