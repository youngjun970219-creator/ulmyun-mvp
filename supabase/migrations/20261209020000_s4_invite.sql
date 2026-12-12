-- S4. 초대 링크 만들기
-- 만드는 것: rotate_invite_token() — 내 집의 초대 토큰을 새로 바꾼다(이전 링크는 바로 못 쓴다)
-- 규칙(decisions Q4): 집마다 링크 1개, 만료 없음, 여러 명이 써도 된다. 구성원 누구나 새로 만들 수 있다.
-- households 표는 앱이 직접 고칠 수 없게 둔다(S2에서 select만 허용). 바꾸는 일은 이 함수로만 한다.

create function public.rotate_invite_token()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_household uuid;
  new_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  -- 부른 사람이 속한 집만 바꾼다(같은 집 구성원 누구나)
  select household_id into caller_household
  from public.members
  where user_id = caller;

  if caller_household is null then
    raise exception 'no_household' using errcode = 'P0002';
  end if;

  update public.households
  set invite_token = new_token,
      invite_rotated_at = now()
  where id = caller_household;

  -- 토큰 값은 이벤트에 남기지 않는다
  perform public.log_event('invite_rotated', '{}'::jsonb);

  return new_token;
end;
$$;

revoke all on function public.rotate_invite_token() from public, anon;
grant execute on function public.rotate_invite_token() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S4, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s4`로 적용한다.
-- 주의: 초대 링크 새로 만들기만 없어진다. 링크 칸(invite_token)은 S2 표에 있어 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.rotate_invite_token();
