-- S23. 투약 기록 (record_medicine)
-- 규칙 (Q14, Q22)
--  - 같은 집 구성원 중 건강 정보에 동의한 사람만 남긴다. S20 정책 records_insert_health가 그대로 막는다
--  - detail: name 약 이름(1~20자) · amount 양(0 초과 1000 이하, 소수 둘째 자리까지) · unit ml/mg/tablet 정/packet 포/drop 방울
--  - 약 추천 · 용량 안내 · 다음 투약 가능 시간은 없다. 남긴 사실만 둔다
--  - 미래 시각은 S14가 막는다

create function public.record_medicine(
  p_child_id uuid,
  p_name text,
  p_amount numeric,
  p_unit text,
  p_started_at timestamptz default null,
  p_memo text default null
)
returns table (record_id uuid, started_at timestamptz)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_id uuid;
  v_at timestamptz;
begin
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000 or p_amount <> round(p_amount, 2) then
    raise exception 'bad_amount' using errcode = '22023';
  end if;
  if p_unit is null or p_unit not in ('ml', 'mg', 'tablet', 'packet', 'drop') then
    raise exception 'bad_unit' using errcode = '22023';
  end if;
  if not public.has_health_consent() then
    raise exception 'health_consent_required' using errcode = '42501';
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (
    v_household,
    p_child_id,
    'medicine',
    coalesce(p_started_at, now()),
    jsonb_build_object('name', v_name, 'amount', p_amount, 'unit', p_unit),
    v_memo,
    auth.uid()
  )
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_medicine(uuid, text, numeric, text, timestamptz, text) from public, anon;
grant execute on function public.record_medicine(uuid, text, numeric, text, timestamptz, text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S23, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s23`로 적용한다
-- 주의: 이미 남은 투약 기록은 그대로 남는다. S20 건강 정보 정책은 건드리지 않는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_medicine(uuid, text, numeric, text, timestamptz, text);
