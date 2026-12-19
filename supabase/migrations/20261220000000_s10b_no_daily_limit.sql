-- S10b 고치기: 집마다 하루 10장 상한 없애기 (12/20 사용자 결정 "하루 한도는 지금 정해두지 맙시다")
-- start_photo_scan()에서 하루 장 수 세기만 뺀다. 동의 · 종류 확인은 그대로.
-- Gemini 무료 등급이 막혔을 때(429)의 "직접 담아 주세요" 안내는 서버 코드에 그대로 남는다.

create or replace function public.start_photo_scan(p_kind text)
returns table (id uuid, photo_path text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_household uuid;
  v_consent timestamptz;
  v_id uuid := gen_random_uuid();
begin
  select m.household_id, m.photo_ai_consent_at into v_household, v_consent
    from public.members m where m.user_id = auth.uid();
  if v_household is null then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if p_kind is distinct from 'food' then
    raise exception 'kind_invalid' using errcode = '22023';
  end if;
  if v_consent is null then
    raise exception 'photo_consent_required' using errcode = '42501';
  end if;

  return query
  insert into public.photo_scans as s (id, household_id, kind, photo_path, created_by)
  values (v_id, v_household, p_kind, v_household::text || '/' || v_id::text || '.jpg', auth.uid())
  returning s.id, s.photo_path;
end;
$$;

revoke all on function public.start_photo_scan(text) from public, anon;
grant execute on function public.start_photo_scan(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기: 20261219030000_s10b_photo_scans.sql의 start_photo_scan 정의를
-- "create or replace function"으로 다시 실행한다(하루 10장 세기가 돌아온다).
-- ─────────────────────────────────────────────────────────────
