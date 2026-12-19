-- S10b. 사진으로 담기: 냉장고 재료 사진 (12/19 사용자 결정, decisions Q14 · Q18, docs/19 C)
-- 만드는 것
--   1. members.photo_ai_consent_at: 사진 인식(Gemini 무료 등급) 동의. 누가 · 언제. 끄면 비운다
--   2. photo_scans · photo_scan_items: 사진 한 장 = 한 줄, AI가 찾은 품목 후보 = 여러 줄 (읽기만 같은 집, 쓰기는 아래 함수로만)
--   3. 함수: set_photo_consent · start_photo_scan(하루 10장 상한 [가정]) · finish_photo_scan · save_photo_scan
--   4. 비공개 저장소 photo-scans (경로 {household_id}/{scan_id}.jpg, 같은 집만)
-- 지킬 것: 사람이 확인 화면에서 [냉장고에 넣기]를 눌러야만 ingredients에 들어간다 (save_photo_scan 하나뿐)

-- ─────────────────────────────────────────────────────────────
-- 1. 사진 인식 동의 (사람마다)
-- ─────────────────────────────────────────────────────────────

alter table public.members add column photo_ai_consent_at timestamptz;
grant update (photo_ai_consent_at) on public.members to authenticated;

create function public.set_photo_consent(p_on boolean)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.members
     set photo_ai_consent_at = case when coalesce(p_on, false) then now() else null end
   where user_id = auth.uid();
  if not found then
    raise exception 'not_member' using errcode = '42501';
  end if;
  perform public.log_event('photo_consent_changed', jsonb_build_object('on', coalesce(p_on, false)));
end;
$$;

revoke all on function public.set_photo_consent(boolean) from public, anon;
grant execute on function public.set_photo_consent(boolean) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 표
-- ─────────────────────────────────────────────────────────────

create table public.photo_scans (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- receipt · order는 S10a(Gemini로 보내지 않음). 지금 함수는 food만 받는다
  kind text not null check (kind in ('receipt', 'order', 'food')),
  photo_path text not null,
  -- reading 읽는 중 · review 확인 대기 · saved 저장됨 · failed 실패
  status text not null default 'reading' check (status in ('reading', 'review', 'saved', 'failed')),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  saved_at timestamptz,
  constraint photo_scans_path_check check (photo_path = household_id::text || '/' || id::text || '.jpg')
);

create index photo_scans_household_day_idx on public.photo_scans (household_id, created_at desc);

create table public.photo_scan_items (
  id uuid primary key default gen_random_uuid(),
  scan_id uuid not null references public.photo_scans (id) on delete cascade,
  position smallint not null,
  -- AI가 읽은 값 (사람이 고친 수를 세려고 남긴다, Q13)
  ai_name text not null,
  ai_quantity numeric(10, 2) not null,
  ai_unit text not null,
  -- 사람이 확인한 값 (저장할 때 채운다)
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30),
  quantity numeric(10, 2) not null check (quantity > 0 and quantity <= 99999),
  unit text not null check (unit = btrim(unit) and char_length(unit) between 1 and 10),
  checked boolean not null default true,
  unique (scan_id, position)
);

alter table public.photo_scans enable row level security;
alter table public.photo_scan_items enable row level security;

create policy photo_scans_select on public.photo_scans
  for select to authenticated
  using (public.is_member(household_id));

create policy photo_scan_items_select on public.photo_scan_items
  for select to authenticated
  using (exists (
    select 1 from public.photo_scans s
    where s.id = scan_id and public.is_member(s.household_id)
  ));

grant select on public.photo_scans, public.photo_scan_items to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. 함수
-- ─────────────────────────────────────────────────────────────

-- 사진 한 장 시작: 동의 · 하루 상한 확인 뒤 줄을 만들고 저장 경로를 돌려준다
create function public.start_photo_scan(p_kind text)
returns table (id uuid, photo_path text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_household uuid;
  v_consent timestamptz;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_count int;
  v_id uuid := gen_random_uuid();
begin
  select m.household_id, m.photo_ai_consent_at into v_household, v_consent
    from public.members m where m.user_id = auth.uid();
  if v_household is null then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if p_kind is distinct from 'food' then
    raise exception 'kind_invalid' using errcode = '22023';
  end if;
  if v_consent is null then
    raise exception 'photo_consent_required' using errcode = '42501';
  end if;

  -- 집마다 하루 10장 [가정] (한국 날짜, 실패한 장도 센다)
  select count(*) into v_count from public.photo_scans s
   where s.household_id = v_household
     and (s.created_at at time zone 'Asia/Seoul')::date = v_today;
  if v_count >= 10 then
    raise exception 'daily_limit' using errcode = '54000';
  end if;

  return query
  insert into public.photo_scans as s (id, household_id, kind, photo_path, created_by)
  values (v_id, v_household, p_kind, v_household::text || '/' || v_id::text || '.jpg', auth.uid())
  returning s.id, s.photo_path;
end;
$$;

-- AI가 찾은 후보를 넣는다. 하나도 없으면 실패로 둔다. 냉장고(ingredients)는 건드리지 않는다
create function public.finish_photo_scan(p_scan uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_pos int := 0;
  v_name text;
  v_qty numeric;
  v_unit text;
begin
  if not exists (
    select 1 from public.photo_scans s
     where s.id = p_scan and s.created_by = auth.uid() and s.status = 'reading'
       and public.is_member(s.household_id)
  ) then
    raise exception 'scan_not_found' using errcode = '42501';
  end if;

  if jsonb_typeof(p_items) = 'array' then
    for v_item in select value from jsonb_array_elements(p_items) limit 40 loop
      v_name := left(btrim(coalesce(v_item ->> 'name', '')), 30);
      v_unit := left(btrim(coalesce(v_item ->> 'unit', '')), 10);
      begin
        v_qty := round((v_item ->> 'quantity')::numeric, 2);
      exception when others then
        v_qty := null;
      end;
      if v_name = '' then continue; end if;
      if v_unit = '' then v_unit := '개'; end if;
      if v_qty is null or v_qty <= 0 or v_qty > 99999 then v_qty := 1; end if;
      v_pos := v_pos + 1;
      insert into public.photo_scan_items (scan_id, position, ai_name, ai_quantity, ai_unit, name, quantity, unit)
      values (p_scan, v_pos, v_name, v_qty, v_unit, v_name, v_qty, v_unit);
    end loop;
  end if;

  update public.photo_scans
     set status = case when v_pos > 0 then 'review' else 'failed' end
   where id = p_scan;
  return v_pos;
end;
$$;

-- 확인 화면의 [냉장고에 넣기]: 사람이 켜 둔 품목만 add_ingredient()로 넣는다 (넘기지 않은 품목은 꺼진 것으로 본다)
-- p_items: [{id, name, quantity, unit, checked}]
create function public.save_photo_scan(p_scan uuid, p_items jsonb)
returns table (ingredient_ids uuid[], saved integer, unchecked integer, edited integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_in jsonb;
  v_name text;
  v_qty numeric;
  v_unit text;
  v_checked boolean;
  v_ids uuid[] := '{}';
  v_saved int := 0;
  v_unchecked int := 0;
  v_edited int := 0;
  v_new uuid;
begin
  if not exists (
    select 1 from public.photo_scans s
     where s.id = p_scan and s.status = 'review' and public.is_member(s.household_id)
  ) then
    raise exception 'scan_not_ready' using errcode = '42501';
  end if;

  for v_row in
    select i.* from public.photo_scan_items i where i.scan_id = p_scan order by i.position
  loop
    select e.value into v_in
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) e
     where e.value ->> 'id' = v_row.id::text
     limit 1;

    v_checked := coalesce((v_in ->> 'checked')::boolean, false);
    v_name := coalesce(btrim(v_in ->> 'name'), v_row.name);
    v_unit := coalesce(btrim(v_in ->> 'unit'), v_row.unit);
    v_qty := coalesce(round((v_in ->> 'quantity')::numeric, 2), v_row.quantity);

    update public.photo_scan_items
       set name = v_name, quantity = v_qty, unit = v_unit, checked = v_checked
     where id = v_row.id;

    if not v_checked then
      v_unchecked := v_unchecked + 1;
      continue;
    end if;
    if v_name <> v_row.ai_name or v_qty <> v_row.ai_quantity or v_unit <> v_row.ai_unit then
      v_edited := v_edited + 1;
    end if;
    select a.id into v_new from public.add_ingredient(v_name, v_qty, v_unit) a;
    v_ids := array_append(v_ids, v_new);
    v_saved := v_saved + 1;
  end loop;

  if v_saved = 0 then
    raise exception 'nothing_checked' using errcode = '22023';
  end if;

  update public.photo_scans set status = 'saved', saved_at = now() where id = p_scan;
  return query select v_ids, v_saved, v_unchecked, v_edited;
end;
$$;

revoke all on function public.start_photo_scan(text) from public, anon;
revoke all on function public.finish_photo_scan(uuid, jsonb) from public, anon;
revoke all on function public.save_photo_scan(uuid, jsonb) from public, anon;
grant execute on function public.start_photo_scan(text) to authenticated;
grant execute on function public.finish_photo_scan(uuid, jsonb) to authenticated;
grant execute on function public.save_photo_scan(uuid, jsonb) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. 비공개 저장소: 2MB 이하 JPEG만 (서버가 1,568px로 다시 저장해 사진 정보를 지운 뒤 올린다)
-- ─────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photo-scans', 'photo-scans', false, 2097152, array['image/jpeg']);

-- 보기 · 지우기: 첫 폴더가 내 집
create function public.photo_scan_folder_ok(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  folders text[] := storage.foldername(object_name);
begin
  if cardinality(folders) <> 1 then
    return false;
  end if;
  return exists (
    select 1 from public.households h
     where h.id::text = folders[1] and public.is_member(h.id)
  );
end;
$$;

-- 올리기: 내가 방금 시작한(읽는 중) 사진 줄의 경로만
create function public.photo_scan_upload_ok(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.photo_scans s
     where s.photo_path = object_name
       and s.status = 'reading'
       and s.created_by = auth.uid()
       and public.is_member(s.household_id)
  );
$$;

revoke all on function public.photo_scan_folder_ok(text) from public, anon;
revoke all on function public.photo_scan_upload_ok(text) from public, anon;
grant execute on function public.photo_scan_folder_ok(text) to authenticated;
grant execute on function public.photo_scan_upload_ok(text) to authenticated;

create policy photo_scans_obj_select on storage.objects
  for select to authenticated
  using (bucket_id = 'photo-scans' and public.photo_scan_folder_ok(name));

create policy photo_scans_obj_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photo-scans' and public.photo_scan_upload_ok(name));

create policy photo_scans_obj_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'photo-scans' and public.photo_scan_folder_ok(name));

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S10b, docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s10b`로 적용한다.
-- 주의: 사진 기록 · 동의 시각이 지워진다. 냉장고에 넣은 재료는 그대로 남는다.
--       저장소 안 사진 파일은 SQL로 지울 수 없어 Supabase Storage 화면에서 먼저 비운다
-- ─────────────────────────────────────────────────────────────
-- drop policy if exists photo_scans_obj_select on storage.objects;
-- drop policy if exists photo_scans_obj_insert on storage.objects;
-- drop policy if exists photo_scans_obj_delete on storage.objects;
-- drop function if exists public.photo_scan_folder_ok(text);
-- drop function if exists public.photo_scan_upload_ok(text);
-- 저장소(photo-scans)는 비운 뒤 Storage 화면에서 지운다
-- drop function if exists public.save_photo_scan(uuid, jsonb);
-- drop function if exists public.finish_photo_scan(uuid, jsonb);
-- drop function if exists public.start_photo_scan(text);
-- drop table if exists public.photo_scan_items;
-- drop table if exists public.photo_scans;
-- drop function if exists public.set_photo_consent(boolean);
-- revoke update (photo_ai_consent_at) on public.members from authenticated;
-- alter table public.members drop column photo_ai_consent_at;
