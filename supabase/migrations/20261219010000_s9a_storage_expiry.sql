-- S9a. 냉장고 보관 위치·기한 칸과 냉장·냉동·실온 목록 (12/15 사용자 결정 "지금", docs/19)
-- 만드는 것: ingredients 칸 3개(storage, expires_on, category), set_ingredient_storage(), set_ingredient_expiry(), delete_ingredient()
-- 규칙
--  - 위치는 냉장(fridge)·냉동(freezer)·실온(room). 기존 재료와 새 재료는 냉장
--  - 소비기한은 사람이 적은 날짜만. 앱이 정하거나 추천하지 않는다 (Q7 12/15). 비워 두면 "기한 없음"
--  - category는 레시피 DB 분류용 칸(S9d). 지금은 비워 둔다
--  - 같은 이름·단위 합치기(Q37, add_ingredient)는 그대로. 합칠 때 위치·기한은 먼저 있던 줄 값을 둔다 [제안]
--  - 같은 집 구성원 모두 고칠 수 있다 (S9와 같음). 알림 없음

alter table public.ingredients
  add column storage text not null default 'fridge'
    check (storage in ('fridge', 'freezer', 'room')),
  add column expires_on date
    check (expires_on is null or expires_on between date '2020-01-01' and date '2100-12-31'),
  add column category text
    check (category is null or (category = btrim(category) and char_length(category) between 1 and 20));

-- 함수가 부른 사람 권한으로 고칠 수 있게 칸 권한을 연다 (RLS ingredients_update: 같은 집만)
grant update (storage, expires_on, deleted_at) on public.ingredients to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 위치 바꾸기
-- ─────────────────────────────────────────────────────────────
create function public.set_ingredient_storage(p_id uuid, p_storage text)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_storage text;
begin
  if p_storage is null or p_storage not in ('fridge', 'freezer', 'room') then
    raise exception 'bad_storage' using errcode = '22023';
  end if;
  update public.ingredients
  set storage = p_storage, updated_at = now()
  where id = p_id and deleted_at is null
  returning storage into v_storage;
  if v_storage is null then
    raise exception 'ingredient_not_found' using errcode = '42501';
  end if;
  return v_storage;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 기한 적기 · 지우기 (null이면 지운다)
-- ─────────────────────────────────────────────────────────────
create function public.set_ingredient_expiry(p_id uuid, p_expires_on date)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_expires_on is not null
     and (p_expires_on < date '2020-01-01' or p_expires_on > date '2100-12-31') then
    raise exception 'bad_date' using errcode = '22008';
  end if;
  update public.ingredients
  set expires_on = p_expires_on, updated_at = now()
  where id = p_id and deleted_at is null
  returning id into v_id;
  if v_id is null then
    raise exception 'ingredient_not_found' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 재료 지우기: deleted_at만 채우고 화면에서 숨긴다 (같은 이름을 다시 넣으면 새 줄)
-- ─────────────────────────────────────────────────────────────
create function public.delete_ingredient(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  update public.ingredients
  set deleted_at = now(), updated_at = now()
  where id = p_id and deleted_at is null
  returning id into v_id;
  if v_id is null then
    raise exception 'ingredient_not_found' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

revoke all on function public.set_ingredient_storage(uuid, text) from public, anon;
revoke all on function public.set_ingredient_expiry(uuid, date) from public, anon;
revoke all on function public.delete_ingredient(uuid) from public, anon;
grant execute on function public.set_ingredient_storage(uuid, text) to authenticated;
grant execute on function public.set_ingredient_expiry(uuid, date) to authenticated;
grant execute on function public.delete_ingredient(uuid) to authenticated;

-- 목록 정렬(위치별, 기한 순)
create index ingredients_storage_expiry_idx
  on public.ingredients (household_id, storage, expires_on)
  where deleted_at is null;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S9a, docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s9a`로 적용한다.
-- 주의: 적어 둔 위치·기한이 지워진다(재료 줄은 남는다). 지운 재료는 deleted_at이 남아 계속 숨겨진다
-- ─────────────────────────────────────────────────────────────
-- drop index if exists public.ingredients_storage_expiry_idx;
-- drop function if exists public.delete_ingredient(uuid);
-- drop function if exists public.set_ingredient_expiry(uuid, date);
-- drop function if exists public.set_ingredient_storage(uuid, text);
-- revoke update (storage, expires_on, deleted_at) on public.ingredients from authenticated;
-- alter table public.ingredients drop column category, drop column expires_on, drop column storage;
