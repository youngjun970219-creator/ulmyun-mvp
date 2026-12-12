-- S2. 동의하고 집 만들기
-- 만드는 것: households(집), members(구성원), events(테스트 숫자), is_member(), create_household(), log_event()
-- 규칙: 모든 데이터의 주인은 집. 한 사람은 집 하나에만 속한다. 모든 표에 행 단위 보안(RLS)을 켠다.

-- ─────────────────────────────────────────────────────────────
-- 1. 표
-- ─────────────────────────────────────────────────────────────

create table public.households (
  id uuid primary key default gen_random_uuid(),
  -- 초대 링크에 들어가는 비밀 값 (S4에서 새로 만들 수 있다). 추측할 수 없는 긴 무작위 값
  invite_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  invite_rotated_at timestamptz,
  created_by uuid not null references auth.users (id),
  -- 끝을 안 누른 기록을 묻는 시간(분). S18·S22에서 쓴다
  feed_ask_minutes integer not null default 40 check (feed_ask_minutes > 0),
  sleep_ask_day_minutes integer not null default 180 check (sleep_ask_day_minutes > 0),
  sleep_ask_night_minutes integer not null default 720 check (sleep_ask_night_minutes > 0),
  created_at timestamptz not null default now()
);

create table public.members (
  -- 기본 키가 user_id라서 한 사람은 한 집에만 속한다
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  consented_at timestamptz not null,
  -- 알레르기·투약·체온·성장·기저귀(사진 포함) 기록에 대한 선택 동의
  health_consent boolean not null default false,
  joined_at timestamptz not null default now()
);

create index members_household_id_idx on public.members (household_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index events_household_id_created_at_idx on public.events (household_id, created_at);

-- ─────────────────────────────────────────────────────────────
-- 2. 같은 집 구성원인지 확인하는 함수
--    security definer: members 표를 읽는 규칙 안에서 다시 members를 읽어도 끝없이 돌지 않게 한다
-- ─────────────────────────────────────────────────────────────

create function public.is_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.members
    where user_id = auth.uid()
      and household_id = target_household_id
  );
$$;

revoke all on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. 행 단위 보안(RLS)
-- ─────────────────────────────────────────────────────────────


alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.events enable row level security;

-- 같은 집 구성원만 읽는다
create policy households_select on public.households
  for select to authenticated
  using (public.is_member(id));

create policy members_select on public.members
  for select to authenticated
  using (public.is_member(household_id));

-- 내 members 줄만 고칠 수 있다 (고칠 수 있는 칸은 아래 grant로 이름·건강 정보 동의만)
create policy members_update_own on public.members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- events에는 정책을 만들지 않는다 = 화면(앱)에서는 읽기·쓰기 모두 막힌다.
-- 쓰기는 아래 log_event()로만, 읽기는 Supabase 화면에서만 한다.

-- 표 권한: 앱 로그인 사용자(authenticated)에게는 필요한 만큼만 준다
revoke all on public.households from anon, authenticated;
revoke all on public.members from anon, authenticated;
revoke all on public.events from anon, authenticated;

grant select on public.households to authenticated;
grant select on public.members to authenticated;
grant update (display_name, health_consent) on public.members to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. 공통 이벤트 기록 함수
--    로그인한 사람의 집을 찾아서 events에 한 줄을 남긴다. 집이 없으면 오류
-- ─────────────────────────────────────────────────────────────

create function public.log_event(event_name text, event_props jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_household uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select household_id into caller_household
  from public.members
  where user_id = caller;

  if caller_household is null then
    raise exception 'no_household' using errcode = 'P0002';
  end if;

  insert into public.events (household_id, user_id, name, props)
  values (caller_household, caller, event_name, coalesce(event_props, '{}'::jsonb));
end;
$$;

revoke all on function public.log_event(text, jsonb) from public, anon;
grant execute on function public.log_event(text, jsonb) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 5. 집 만들기: 집 + 첫 구성원 + 초대 토큰 + household_created 이벤트를 한 번에
--    이미 집이 있는 사람이 다시 부르면 오류(23505)
-- ─────────────────────────────────────────────────────────────

create function public.create_household(p_display_name text, p_health_consent boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  clean_name text := btrim(coalesce(p_display_name, ''));
  new_household uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  if char_length(clean_name) not between 1 and 20 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  if exists (select 1 from public.members where user_id = caller) then
    raise exception 'already_member' using errcode = '23505';
  end if;

  insert into public.households (created_by)
  values (caller)
  returning id into new_household;

  insert into public.members (user_id, household_id, display_name, consented_at, health_consent)
  values (caller, new_household, clean_name, now(), coalesce(p_health_consent, false));

  perform public.log_event(
    'household_created',
    jsonb_build_object('health_consent', coalesce(p_health_consent, false))
  );

  return new_household;
end;
$$;

revoke all on function public.create_household(text, boolean) from public, anon;
grant execute on function public.create_household(text, boolean) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S2, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s2`로 적용한다.
-- 주의: 집·구성원·이벤트가 모두 지워진다. 뒤 슬라이스(S3~)를 먼저 되돌린 뒤에만 쓴다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.create_household(text, boolean);
-- drop function if exists public.log_event(text, jsonb);
-- drop table if exists public.events;
-- drop table if exists public.members;
-- drop table if exists public.households;
-- drop function if exists public.is_member(uuid);
