-- S9b. 재료 담기 화면: "자주 넣은 재료"를 넣은 횟수 순으로 보여 주려고 횟수 칸을 더한다 (12/19 사용자 결정)
-- 만드는 것: ingredients.add_count, add_ingredient() 고침(합칠 때 횟수 +1)
-- 규칙
--  - 처음 넣으면 1, 같은 이름·단위로 다시 넣어 합쳐질 때마다 1씩 는다. 기존 재료는 1부터
--  - 우리 집이 넣은 횟수만 센다. 다른 집 기록으로 순위를 만들지 않는다 (Q37 12/15)
--  - 합칠 때 위치·기한은 먼저 있던 줄 값을 둔다 (S9a 그대로)

alter table public.ingredients
  add column add_count integer not null default 1 check (add_count between 1 and 1000000);

create or replace function public.add_ingredient(p_name text, p_quantity numeric, p_unit text)
returns table (id uuid, quantity numeric, merged boolean)
language plpgsql
security invoker
set search_path = public
as $$
#variable_conflict use_column
declare
  v_household uuid;
  v_name text := btrim(p_name);
  v_unit text := btrim(p_unit);
begin
  select m.household_id into v_household from public.members m where m.user_id = auth.uid();
  if v_household is null then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'quantity_invalid' using errcode = '22023';
  end if;

  return query
  insert into public.ingredients as i (household_id, name, quantity, unit, created_by)
  values (v_household, v_name, p_quantity, v_unit, auth.uid())
  on conflict (household_id, name, unit) where deleted_at is null
  do update set
    quantity = least(i.quantity + excluded.quantity, 99999),
    added_on = (now() at time zone 'Asia/Seoul')::date,
    add_count = least(i.add_count + 1, 1000000),
    updated_at = now()
  returning i.id, i.quantity, (i.xmax <> 0);
end;
$$;

grant update (add_count) on public.ingredients to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S9b, docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s9b`로 적용한다. 넣은 횟수만 사라진다
-- ─────────────────────────────────────────────────────────────
-- create or replace function public.add_ingredient(p_name text, p_quantity numeric, p_unit text)
-- returns table (id uuid, quantity numeric, merged boolean)
-- language plpgsql security invoker set search_path = public as $$
-- #variable_conflict use_column
-- declare
--   v_household uuid;
--   v_name text := btrim(p_name);
--   v_unit text := btrim(p_unit);
-- begin
--   select m.household_id into v_household from public.members m where m.user_id = auth.uid();
--   if v_household is null then raise exception 'not_member' using errcode = '42501'; end if;
--   if p_quantity is null or p_quantity <= 0 then raise exception 'quantity_invalid' using errcode = '22023'; end if;
--   return query
--   insert into public.ingredients as i (household_id, name, quantity, unit, created_by)
--   values (v_household, v_name, p_quantity, v_unit, auth.uid())
--   on conflict (household_id, name, unit) where deleted_at is null
--   do update set quantity = least(i.quantity + excluded.quantity, 99999),
--     added_on = (now() at time zone 'Asia/Seoul')::date, updated_at = now()
--   returning i.id, i.quantity, (i.xmax <> 0);
-- end; $$;
-- revoke update (add_count) on public.ingredients from authenticated;
-- alter table public.ingredients drop column add_count;
