import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { mustRead } from "@/lib/must-read";
import { SELECTED_CHILD_COOKIE } from "@/lib/selected-child";

// 기록 모아보기에서 보는 아이: 주소의 child → 홈에서 고른 아이 → 첫 아이 (S55a · S32)
export async function loadPatternChild(wanted: string | undefined) {
  const supabase = await createClient();
  const [kidsRead, cookieStore] = await Promise.all([
    supabase
      .from("children")
      .select("id, nickname")
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at")
      .returns<{ id: string; nickname: string }[]>(),
    cookies(),
  ]);
  mustRead(kidsRead);
  const list = kidsRead.data ?? [];
  const savedId = cookieStore.get(SELECTED_CHILD_COOKIE)?.value;
  const child =
    list.find((k) => k.id === wanted) ?? list.find((k) => k.id === savedId) ?? list[0] ?? null;
  return { list, child };
}
