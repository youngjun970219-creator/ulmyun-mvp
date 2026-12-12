-- S14. 기록 표(records) 만들기
-- 기록 12가지를 표 하나에 kind로 나눠 담는다 (slices.md "기록(records) 테이블 한 장 정리", Q21·Q22)
-- 이 슬라이스는 표·보기 권한·검사만 만든다. 쓰기(저장 함수)는 S15부터 슬라이스마다 더한다
-- 규칙
--  - 같은 집 구성원만 본다
--  - 일어난 일 기록은 미래 시각으로 남길 수 없다 (Q12)
--  - 한 아이에게 진행 중인 먹이기 타이머(모유·분유)는 하나, 진행 중인 수면은 하나. 유축은 아이와 따로, 사람마다 하나 (Q22)
--    (먹이기와 수면이 동시에 돌지 않게 하는 것은 S17에서 맞춘다)

create table public.records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  -- 유축(pump)만 비어 있다
  child_id uuid references public.children (id) on delete cascade,
  kind text not null check (kind in (
    'puree', 'meal', 'snack', 'breast', 'formula', 'pump',
    'diaper', 'sleep', 'activity', 'medicine', 'temperature', 'growth', 'note'
  )),
  started_at timestamptz not null default now(),
  -- 시작·끝 기록의 끝. 비어 있으면 진행 중
  ended_at timestamptz,
  ended_by uuid references auth.users (id),
  prepared_food_id uuid references public.prepared_foods (id),
  menu text check (menu is null or (menu = btrim(menu) and char_length(menu) between 1 and 40)),
  detail jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  memo text check (memo is null or char_length(memo) <= 500),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  edited_by uuid references auth.users (id),
  edited_at timestamptz,
  -- 지울 때는 이 칸만 채우고 화면에서 숨긴다 (지우기는 S21)
  deleted_at timestamptz,
  constraint records_child_required check ((kind = 'pump') = (child_id is null)),
  constraint records_end_after_start check (ended_at is null or ended_at >= started_at)
);

-- 홈 읽기: 아이마다 종류별 마지막 기록, 오늘 기록
create index records_child_kind_idx on public.records (child_id, kind, started_at desc) where deleted_at is null;
create index records_household_idx on public.records (household_id, started_at desc) where deleted_at is null;

-- 진행 중은 하나만 (Q22)
create unique index records_one_feed_timer on public.records (child_id)
  where kind in ('breast', 'formula') and ended_at is null and deleted_at is null;
create unique index records_one_sleep_timer on public.records (child_id)
  where kind = 'sleep' and ended_at is null and deleted_at is null;
create unique index records_one_pump_timer on public.records (created_by)
  where kind = 'pump' and ended_at is null and deleted_at is null;

-- ─────────────────────────────────────────────────────────────
-- 저장 전 검사
--  - 시각이 미래면 막는다 (Q12). 기기 시계 차이를 생각해 1분까지는 둔다
--  - 아이·준비된 이유식이 같은 집 것인지 확인한다
-- ─────────────────────────────────────────────────────────────

create function public.records_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.started_at > now() + interval '1 minute'
     or (new.ended_at is not null and new.ended_at > now() + interval '1 minute') then
    raise exception 'record_in_future' using errcode = '22008';
  end if;

  if new.child_id is not null and not exists (
    select 1 from public.children c
    where c.id = new.child_id and c.household_id = new.household_id
  ) then
    raise exception 'child_not_in_household' using errcode = '23503';
  end if;

  if new.prepared_food_id is not null and not exists (
    select 1 from public.prepared_foods f
    where f.id = new.prepared_food_id and f.household_id = new.household_id
  ) then
    raise exception 'food_not_in_household' using errcode = '23503';
  end if;

  return new;
end;
$$;

create trigger records_guard
  before insert or update on public.records
  for each row execute function public.records_guard();

-- ─────────────────────────────────────────────────────────────
-- 행 단위 보안(RLS): 같은 집 구성원만 본다. 쓰기 정책·권한은 S15부터 더한다
-- ─────────────────────────────────────────────────────────────

alter table public.records enable row level security;

create policy records_select on public.records
  for select to authenticated
  using (public.is_member(household_id));

revoke all on public.records from anon, authenticated;
grant select on public.records to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S14, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s14`로 적용한다.
-- 주의: 기록이 모두 지워진다. S15부터 기록이 쌓이므로 그 뒤에는 꼭 먼저 백업한다
-- ─────────────────────────────────────────────────────────────
-- drop table if exists public.records;
-- drop function if exists public.records_guard();
