-- S7 알림 종류별 끄기 (slices.md S7, Q10 · Q22)
-- 만드는 것: push_prefs 표(사람 · 종류 · 켜짐), household_push_targets(p_kind)
-- - 줄이 없으면 켜진 것으로 본다. 끄면 enabled=false 줄이 생긴다
-- - 내 설정만 보고 바꾼다(RLS)
-- - 받는 사람을 고를 때 그 종류를 끈 사람은 뺀다

-- ─────────────────────────────────────────────────────────────
-- 1. 표
-- ─────────────────────────────────────────────────────────────

create table public.push_prefs (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in (
    'puree_meal',    -- 이유식 · 밥 · 간식
    'breast',        -- 모유
    'formula',       -- 분유
    'pump',          -- 유축
    'diaper',        -- 기저귀
    'sleep',         -- 수면
    'activity',      -- 활동
    'medicine',      -- 투약
    'temperature',   -- 체온
    'growth',        -- 성장
    'note',          -- 노트
    'food_prepared'  -- 이유식 준비
  )),
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

comment on table public.push_prefs is 'S7 알림 종류별 켜기/끄기. 줄이 없으면 켜짐';

alter table public.push_prefs enable row level security;

create policy "내 알림 설정 보기" on public.push_prefs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "내 알림 설정 넣기" on public.push_prefs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "내 알림 설정 바꾸기" on public.push_prefs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.push_prefs from anon, public;
grant select, insert, update on public.push_prefs to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 받는 사람 고르기: 종류를 받아 끈 사람을 뺀다
--    S6의 인자 없는 함수는 새 코드를 배포한 뒤 `…_s7_drop_old_targets`에서 지운다
--    (먼저 지우면 배포 전까지 지금 사이트의 알림이 멈춘다)
-- ─────────────────────────────────────────────────────────────

create function public.household_push_targets(p_kind text)
returns table (endpoint text, p256dh text, auth text)
language sql
stable
security definer
set search_path = public
as $$
  select s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s
  join public.members m on m.user_id = s.user_id
  where m.household_id = (select household_id from public.members where user_id = auth.uid())
    and s.user_id <> auth.uid()
    and not exists (
      select 1 from public.push_prefs p
      where p.user_id = s.user_id and p.kind = p_kind and p.enabled = false
    );
$$;

revoke all on function public.household_push_targets(text) from public, anon;
grant execute on function public.household_push_targets(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 코드를 먼저 git revert 한 뒤, 아래 주석을 풀어 새 마이그레이션 `…_revert_s7`로 적용한다.
-- 주의: 사람들이 끈 알림 종류 설정이 지워진다(다시 모두 켜짐). 기록 데이터는 그대로다
-- ─────────────────────────────────────────────────────────────
-- (`…_s7_drop_old_targets`를 적용했다면) 인자 없는 함수를 먼저 다시 만든 뒤 코드를 되돌린다:
-- create function public.household_push_targets()
-- returns table (endpoint text, p256dh text, auth text)
-- language sql stable security definer set search_path = public
-- as $$
--   select s.endpoint, s.p256dh, s.auth
--   from public.push_subscriptions s
--   join public.members m on m.user_id = s.user_id
--   where m.household_id = (select household_id from public.members where user_id = auth.uid())
--     and s.user_id <> auth.uid();
-- $$;
-- revoke all on function public.household_push_targets() from public, anon;
-- grant execute on function public.household_push_targets() to authenticated;
-- 코드를 되돌린 뒤:
-- drop function public.household_push_targets(text);
-- drop table public.push_prefs;
