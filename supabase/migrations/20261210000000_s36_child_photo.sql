-- S36. 아이 사진 넣기
-- 만드는 것: children.photo_path 칸, 비공개 저장소 child-photos, 저장소 권한(같은 집 구성원만)
-- 경로 규칙: {household_id}/{child_id}/{무작위}.jpg  (첫 폴더 = 집, 둘째 폴더 = 아이)
-- 사진은 보호자가 넣을 때만 받는다(Q14). 건강 정보 동의와 묶지 않는다.

-- ─────────────────────────────────────────────────────────────
-- 1. 아이 표에 사진 경로 칸
-- ─────────────────────────────────────────────────────────────

alter table public.children
  add column photo_path text,
  -- 사진 경로는 반드시 이 집·이 아이 폴더 안이어야 한다
  add constraint children_photo_path_check
    check (photo_path is null or photo_path like household_id::text || '/' || id::text || '/%');

grant update (photo_path) on public.children to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 비공개 저장소: 1MB 이하 JPEG만 (앱이 512px로 줄여서 올린다)
-- ─────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('child-photos', 'child-photos', false, 1048576, array['image/jpeg']);

-- ─────────────────────────────────────────────────────────────
-- 3. 저장소 권한: 같은 집 구성원만 보기·올리기·지우기
--    올릴 때는 둘째 폴더가 그 집의 (지우지 않은) 아이여야 한다
-- ─────────────────────────────────────────────────────────────

create function public.child_photo_folder_ok(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folders text[] := storage.foldername(object_name);
begin
  if cardinality(folders) <> 2 then
    return false;
  end if;
  return exists (
    select 1
    from public.children c
    where c.id::text = folders[2]
      and c.household_id::text = folders[1]
      and c.deleted_at is null
      and public.is_member(c.household_id)
  );
end;
$$;

revoke all on function public.child_photo_folder_ok(text) from public, anon;
grant execute on function public.child_photo_folder_ok(text) to authenticated;

create policy child_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'child-photos' and public.child_photo_folder_ok(name));

create policy child_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'child-photos' and public.child_photo_folder_ok(name));

create policy child_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'child-photos' and public.child_photo_folder_ok(name));

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S36, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s36`로 적용한다.
-- 주의: 사진 경로가 지워진다. 저장소 안 사진 파일은 SQL로 지울 수 없어 Supabase Storage 화면(또는 앱)에서 먼저 비운다
-- ─────────────────────────────────────────────────────────────
-- drop policy if exists child_photos_select on storage.objects;
-- drop policy if exists child_photos_insert on storage.objects;
-- drop policy if exists child_photos_delete on storage.objects;
-- drop function if exists public.child_photo_folder_ok(text);
-- 저장소(child-photos)는 비운 뒤 Storage 화면에서 지운다
-- revoke update (photo_path) on public.children from authenticated;
-- alter table public.children drop constraint if exists children_photo_path_check;
-- alter table public.children drop column if exists photo_path;
