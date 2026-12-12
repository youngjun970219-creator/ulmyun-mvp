-- S9. 장 본 재료 직접 남기기 (냉장고)
-- 만드는 것: ingredients(냉장고 재료) 표, 행 단위 보안(RLS), add_ingredient(), change_ingredient_quantity()
-- 규칙
--  - 같은 집 구성원 모두 보기·추가·고치기. 알림 없음 (Q8)
--  - 이름은 글자. 앞뒤 빈칸을 지우고, 같은 집에 이름·단위가 같은 재료가 있으면 새 줄 대신 수량을 더한다 (Q37)
--  - 수량은 사람이 +/−로 고친다. 0 아래로 내려가지 않는다. 자동 차감은 3주차(S13)
--  - ingredient_id: 정해진 재료 목록과 잇는 칸. 목록 출처가 정해질 때까지 비워 둔다 (Q37)

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30),
  quantity numeric(10, 2) not null default 0 check (quantity >= 0 and quantity <= 99999),
  unit text not null check (unit = btrim(unit) and char_length(unit) between 1 and 10),
  -- 넣은 날짜(한국 날짜). 같은 재료를 더 넣으면 마지막으로 넣은 날로 바뀐다 [제안]
  added_on date not null default (now() at time zone 'Asia/Seoul')::date,
  ingredient_id uuid,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 지울 때는 이 칸만 채우고 화면에서 숨긴다 (지우기는 다른 슬라이스)
  deleted_at timestamptz
);

-- 같은 집에 이름·단위가 같은 재료는 한 줄만 (지운 것은 빼고)
create unique index ingredients_same_name_unit
  on public.ingredients (household_id, name, unit)
  where deleted_at is null;

create index ingredients_household_idx on public.ingredients (household_id, updated_at desc);

-- ─────────────────────────────────────────────────────────────
-- 행 단위 보안(RLS): 같은 집 구성원만
-- ─────────────────────────────────────────────────────────────

alter table public.ingredients enable row level security;

create policy ingredients_select on public.ingredients
  for select to authenticated
  using (public.is_member(household_id));

create policy ingredients_insert on public.ingredients
  for insert to authenticated
  with check (public.is_member(household_id) and created_by = auth.uid());

create policy ingredients_update on public.ingredients
  for update to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));

-- 표 권한: 읽기만 바로 열고, 쓰기는 아래 두 함수로만 한다
revoke all on public.ingredients from anon, authenticated;
grant select on public.ingredients to authenticated;
grant insert (household_id, name, quantity, unit, created_by) on public.ingredients to authenticated;
grant update (quantity, added_on, updated_at) on public.ingredients to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 재료 넣기: 이름·단위가 같으면 수량을 더한다 (한 번에 처리해 두 번 눌러도 줄이 둘 생기지 않는다)
-- security invoker: 부른 사람의 권한과 RLS가 그대로 적용된다
-- ─────────────────────────────────────────────────────────────

create function public.add_ingredient(p_name text, p_quantity numeric, p_unit text)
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
    updated_at = now()
  returning i.id, i.quantity, (i.xmax <> 0);
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- [−] [+]: 수량을 바꾼다. 0 아래로 내려가지 않는다
-- ─────────────────────────────────────────────────────────────

create function public.change_ingredient_quantity(p_id uuid, p_delta numeric)
returns numeric
language sql
security invoker
set search_path = public
as $$
  update public.ingredients
  set quantity = least(greatest(quantity + p_delta, 0), 99999),
      updated_at = now()
  where id = p_id and deleted_at is null
  returning quantity;
$$;

revoke all on function public.add_ingredient(text, numeric, text) from public, anon;
revoke all on function public.change_ingredient_quantity(uuid, numeric) from public, anon;
grant execute on function public.add_ingredient(text, numeric, text) to authenticated;
grant execute on function public.change_ingredient_quantity(uuid, numeric) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S9, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s9`로 적용한다.
-- 주의: 냉장고 재료가 모두 지워진다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.change_ingredient_quantity(uuid, numeric);
-- drop function if exists public.add_ingredient(text, numeric, text);
-- drop table if exists public.ingredients;
