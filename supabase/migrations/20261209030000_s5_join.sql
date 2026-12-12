-- S5. 초대 링크로 들어오기
-- 만드는 것: invite_info() — 링크가 맞으면 집 만든 사람의 이름만 알려 준다
--           join_household() — 링크가 맞을 때만 구성원으로 넣는다 + member_joined 이벤트
-- 규칙(decisions Q2·Q4): 초대받은 사람은 익명 로그인 + 표시 이름만. 한 사람은 집 하나에만 속한다.

-- ─────────────────────────────────────────────────────────────
-- 1. 링크 확인: 로그인 전에도 부를 수 있다. 이름 말고는 아무것도 돌려주지 않는다
--    링크가 틀리거나 이미 바뀐 링크면 null
-- ─────────────────────────────────────────────────────────────

create function public.invite_info(p_token text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.display_name
  from public.households h
  join public.members m on m.household_id = h.id
  where h.invite_token = p_token
  -- 집 만든 사람의 이름. 없으면 가장 먼저 들어온 사람
  order by (m.user_id = h.created_by) desc, m.joined_at
  limit 1;
$$;

revoke all on function public.invite_info(text) from public;
grant execute on function public.invite_info(text) to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 들어오기: 구성원 줄 추가 + member_joined 이벤트를 한 번에
--    이미 이 집 사람이면 그냥 집 id를 돌려준다(두 번 눌러도 괜찮다)
--    다른 집 사람이면 오류(23505), 링크가 틀리면 오류(P0002)
-- ─────────────────────────────────────────────────────────────

create function public.join_household(
  p_token text,
  p_display_name text,
  p_health_consent boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  clean_name text := btrim(coalesce(p_display_name, ''));
  target_household uuid;
  current_household uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select id into target_household
  from public.households
  where invite_token = p_token;

  if target_household is null then
    raise exception 'invalid_invite' using errcode = 'P0002';
  end if;

  select household_id into current_household
  from public.members
  where user_id = caller;

  if current_household = target_household then
    return target_household;
  end if;

  if current_household is not null then
    raise exception 'already_member' using errcode = '23505';
  end if;

  if char_length(clean_name) not between 1 and 20 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;

  insert into public.members (user_id, household_id, display_name, consented_at, health_consent)
  values (caller, target_household, clean_name, now(), coalesce(p_health_consent, false));

  perform public.log_event(
    'member_joined',
    jsonb_build_object('health_consent', coalesce(p_health_consent, false))
  );

  return target_household;
end;
$$;

revoke all on function public.join_household(text, text, boolean) from public, anon;
grant execute on function public.join_household(text, text, boolean) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S5, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s5`로 적용한다.
-- 주의: 초대 링크로 들어오기가 막힌다. 이미 들어온 구성원은 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.join_household(text, text, boolean);
-- drop function if exists public.invite_info(text);
