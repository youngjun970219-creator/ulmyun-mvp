-- S12. 만든 이유식 남기기 (준비된 이유식)
-- 만드는 것: prepared_foods(준비된 이유식) 표, 저장 전 검사(만든 날짜 미래 막기), 행 단위 보안(RLS), change_prepared_food_count()
-- 규칙 (Q7)
--  - 집 공용 목록 하나. 같은 집 구성원 모두 보기·추가·고치기
--  - 개수는 정수, 1개 = 한 번 먹일 분량. 0 아래로 내려가지 않는다. 0개는 화면 목록에서 빠진다
--  - 만든 날짜만 보여 준다. 보관 기한 경고 없음
--  - recipe_id: 레시피로 만든 경우(S11 뒤). 지금은 비워 둔다

create table public.prepared_foods (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30),
  count integer not null check (count between 0 and 999),
  made_on date not null default (now() at time zone 'Asia/Seoul')::date,
  recipe_id uuid,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 지울 때는 이 칸만 채우고 화면에서 숨긴다 (지우기는 다른 슬라이스)
  deleted_at timestamptz
);

create index prepared_foods_household_idx on public.prepared_foods (household_id, made_on desc, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- 저장 전 검사: 만든 날짜가 한국 시간 오늘보다 뒤면 막는다 (Q12 미래 시각 저장 안 함)
-- ─────────────────────────────────────────────────────────────

create function public.prepared_foods_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.made_on > (now() at time zone 'Asia/Seoul')::date then
    raise exception 'made_on_in_future' using errcode = '22008';
  end if;
  return new;
end;
$$;

create trigger prepared_foods_guard
  before insert or update on public.prepared_foods
  for each row execute function public.prepared_foods_guard();

-- ─────────────────────────────────────────────────────────────
-- 행 단위 보안(RLS): 같은 집 구성원만
-- ─────────────────────────────────────────────────────────────

alter table public.prepared_foods enable row level security;

create policy prepared_foods_select on public.prepared_foods
  for select to authenticated
  using (public.is_member(household_id));

create policy prepared_foods_insert on public.prepared_foods
  for insert to authenticated
  with check (public.is_member(household_id) and created_by = auth.uid());

create policy prepared_foods_update on public.prepared_foods
  for update to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));

-- 표 권한: 필요한 칸만. 집·남긴 사람·만든 시각은 고칠 수 없다
revoke all on public.prepared_foods from anon, authenticated;
grant select on public.prepared_foods to authenticated;
grant insert (household_id, name, count, made_on, created_by) on public.prepared_foods to authenticated;
grant update (count, updated_at) on public.prepared_foods to authenticated;

-- ─────────────────────────────────────────────────────────────
-- [−] [+]: 개수를 바꾼다. 0 아래로 내려가지 않는다 (두 사람이 동시에 눌러도 한 번에 계산)
-- security invoker: 부른 사람의 권한과 RLS가 그대로 적용된다
-- ─────────────────────────────────────────────────────────────

create function public.change_prepared_food_count(p_id uuid, p_delta integer)
returns integer
language sql
security invoker
set search_path = public
as $$
  update public.prepared_foods
  set count = least(greatest(count + p_delta, 0), 999),
      updated_at = now()
  where id = p_id and deleted_at is null
  returning count;
$$;

revoke all on function public.change_prepared_food_count(uuid, integer) from public, anon;
grant execute on function public.change_prepared_food_count(uuid, integer) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S12, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s12`로 적용한다.
-- 주의: 준비된 이유식이 모두 지워진다. records(S14)가 이 표를 가리키므로 S14를 먼저 되돌린다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.change_prepared_food_count(uuid, integer);
-- drop table if exists public.prepared_foods;
-- drop function if exists public.prepared_foods_guard();
