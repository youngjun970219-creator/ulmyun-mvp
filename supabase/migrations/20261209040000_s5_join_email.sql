-- S5 보완 (12/9, decisions Q2 변경): 초대받은 사람도 들어올 때 이메일 인증
-- join_household()를 바꿔 익명 계정은 집에 들어오지 못하게 한다(오류 42501).
-- 나머지 규칙(토큰 확인, 한 사람 한 집, member_joined 이벤트)은 그대로.

create or replace function public.join_household(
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

  -- 12/9 Q2: 이메일로 확인한 계정만 들어온다. 익명 계정은 막는다
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'email_required' using errcode = '42501';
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

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S5 (이메일 인증), 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s5`로 적용한다.
-- 주의: 함수를 지우지 않고 이전 정의로 바꾼다
-- ─────────────────────────────────────────────────────────────
-- 20261209030000_s5_join.sql 의 "create function public.join_household(" 부분을
-- "create or replace function"으로 바꿔 그대로 다시 적용한다
