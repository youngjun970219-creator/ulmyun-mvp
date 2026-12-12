-- S6. 알림 켜기 (웹 푸시)
-- 만드는 것: push_subscriptions(기기별 알림 구독), 구독 저장 함수, 같은 집 알림 대상 함수, 끊긴 구독 지우기 함수
-- 규칙: 내 구독만 보고 지운다. 다른 사람 구독은 서버가 함수로만 꺼낸다(화면에서 표를 직접 읽지 못함).
--       알림을 실제로 보내려면 서버에만 있는 개인 키(VAPID)가 필요하다.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 1. 구독 저장: 같은 기기(endpoint)가 이미 있으면 지금 로그인한 사람 것으로 바꾼다
--    (한 기기에서 다른 계정으로 로그인했을 때 예전 사람에게 알림이 가지 않게)
-- ─────────────────────────────────────────────────────────────

create function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        created_at = now();
end;
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 알림 대상: 부른 사람과 같은 집 구성원의 구독. 부른 사람 자신은 뺀다
--    (기록을 남긴 사람을 뺀 집 구성원 모두에게 보낸다, Q10)
-- ─────────────────────────────────────────────────────────────

create function public.household_push_targets()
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
    and s.user_id <> auth.uid();
$$;

revoke all on function public.household_push_targets() from public, anon;
grant execute on function public.household_push_targets() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 3. 끊긴 구독 지우기: 알림 서버가 "없는 구독"(404·410)이라고 하면 지운다
--    내 구독이거나 같은 집 구성원의 구독만 지울 수 있다
-- ─────────────────────────────────────────────────────────────

create function public.remove_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions s
  using public.members m
  where s.endpoint = p_endpoint
    and m.user_id = s.user_id
    and (
      s.user_id = auth.uid()
      or m.household_id = (select household_id from public.members where user_id = auth.uid())
    );
$$;

revoke all on function public.remove_push_subscription(text) from public, anon;
grant execute on function public.remove_push_subscription(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S6, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s6`로 적용한다.
-- 주의: 알림 구독이 모두 지워진다. 알림을 쓰는 뒤 슬라이스(S12~)의 알림이 조용히 멈춘다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.remove_push_subscription(text);
-- drop function if exists public.household_push_targets();
-- drop function if exists public.save_push_subscription(text, text, text, text);
-- drop table if exists public.push_subscriptions;
