-- S10a. 사진으로 담기: 영수증 · 주문내역 (12/20 사용자 결정, decisions Q18 · Q14)
-- 사진은 Gemini로 보내지 않는다. 휴대폰이 글자를 읽고, 카드 · 승인 · 전화번호 같은 숫자와 개인정보 줄을 가린 뒤
-- 글자만 Gemini 무료 등급으로 보내 품목 후보를 받는다. 사진은 S10b처럼 우리 비공개 저장소에만 둔다.
-- 만드는 것
--   1. members.receipt_ai_consent_at: 영수증 글자 인식 동의 (재료 사진 동의와 따로). 누가 · 언제. 끄면 비운다
--   2. set_receipt_consent(): 동의 켜고 끄기 (이벤트 photo_consent_changed, kind receipt)
--   3. start_photo_scan(): 종류 receipt · order도 받는다. 종류마다 맞는 동의가 있어야 시작된다
-- 표 · 저장소 · finish_photo_scan · save_photo_scan은 S10b 그대로 쓴다

-- ─────────────────────────────────────────────────────────────
-- 1. 영수증 글자 인식 동의 (사람마다)
-- ─────────────────────────────────────────────────────────────

alter table public.members add column receipt_ai_consent_at timestamptz;
grant update (receipt_ai_consent_at) on public.members to authenticated;

create function public.set_receipt_consent(p_on boolean)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.members
     set receipt_ai_consent_at = case when coalesce(p_on, false) then now() else null end
   where user_id = auth.uid();
  if not found then
    raise exception 'not_member' using errcode = '42501';
  end if;
  perform public.log_event(
    'photo_consent_changed',
    jsonb_build_object('on', coalesce(p_on, false), 'kind', 'receipt')
  );
end;
$$;

revoke all on function public.set_receipt_consent(boolean) from public, anon;
grant execute on function public.set_receipt_consent(boolean) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 2. 사진 한 장 시작: food는 재료 사진 동의, receipt · order는 영수증 동의
-- ─────────────────────────────────────────────────────────────

create or replace function public.start_photo_scan(p_kind text)
returns table (id uuid, photo_path text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_household uuid;
  v_photo_consent timestamptz;
  v_receipt_consent timestamptz;
  v_id uuid := gen_random_uuid();
begin
  select m.household_id, m.photo_ai_consent_at, m.receipt_ai_consent_at
    into v_household, v_photo_consent, v_receipt_consent
    from public.members m where m.user_id = auth.uid();
  if v_household is null then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('food', 'receipt', 'order') then
    raise exception 'kind_invalid' using errcode = '22023';
  end if;
  if p_kind = 'food' and v_photo_consent is null then
    raise exception 'photo_consent_required' using errcode = '42501';
  end if;
  if p_kind in ('receipt', 'order') and v_receipt_consent is null then
    raise exception 'receipt_consent_required' using errcode = '42501';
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
-- 되돌리기 (영수증 · 주문내역 스캔이 있으면 그 사진을 저장소에서 먼저 지운 뒤)
--   delete from public.photo_scans where kind in ('receipt', 'order');
--   20261220000000_s10b_no_daily_limit.sql의 start_photo_scan 정의를 다시 실행한다 (food만 받음)
--   drop function if exists public.set_receipt_consent(boolean);
--   revoke update (receipt_ai_consent_at) on public.members from authenticated;
--   alter table public.members drop column receipt_ai_consent_at;
-- ─────────────────────────────────────────────────────────────
