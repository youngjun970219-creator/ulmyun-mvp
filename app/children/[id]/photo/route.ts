import { createClient } from "@/lib/supabase/server";
import { CHILD_PHOTO_BUCKET } from "@/lib/child-photo";

// 아이 사진 보기 (S36). 로그인한 같은 집 구성원만 받는다.
// 아이 줄과 저장소 모두 행 단위 보안이 걸려 있어서, 다른 집 사람은 404를 받는다
export async function GET(_request: Request, ctx: RouteContext<"/children/[id]/photo">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("로그인이 필요해요", { status: 401 });

  const { data: child } = await supabase
    .from("children")
    .select("photo_path")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!child?.photo_path) return new Response("사진이 없어요", { status: 404 });

  const { data: file, error } = await supabase.storage
    .from(CHILD_PHOTO_BUCKET)
    .download(child.photo_path);
  if (error || !file) return new Response("사진이 없어요", { status: 404 });

  return new Response(file, {
    headers: {
      "Content-Type": "image/jpeg",
      // 이 기기에서만 보관한다(공유 캐시 금지). 주소의 v 값이 바뀌면 새로 받는다
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
