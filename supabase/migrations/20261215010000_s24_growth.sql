-- S24 성장 기록 (12/15)
--   record_growth(): 키(cm) · 몸무게(kg) · 머리둘레(cm) 중 잰 것만(하나 이상) 저장한다.
--   records.kind 'growth'와 건강 정보 동의 정책(records_insert_health)은 S20에서 이미 있다.
--   체온은 S30d에서 만들었고, 잰 곳 칸은 넣지 않는다(12/14 사용자 결정, Q51).
--   판정 글(정상 · 작아요)은 없다. 기준선 비교는 S34(출처 확인 뒤).
-- 범위 [가정: 0~6세 아이를 잴 수 있는 값을 넉넉히]: 키 30~130cm, 몸무게 1~40kg, 머리둘레 25~60cm
-- 소수: 키 · 머리둘레 한 자리, 몸무게 두 자리 [가정]

create function public.record_growth(
  p_child_id uuid,
  p_height_cm numeric default null,
  p_weight_kg numeric default null,
  p_head_cm numeric default null,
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
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_detail jsonb := '{}'::jsonb;
  v_id uuid;
  v_at timestamptz;
begin
  if p_height_cm is null and p_weight_kg is null and p_head_cm is null then
    raise exception 'growth_empty' using errcode = '22023';
  end if;
  if p_height_cm is not null and (p_height_cm < 30 or p_height_cm > 130 or p_height_cm <> round(p_height_cm, 1)) then
    raise exception 'bad_height' using errcode = '22023';
  end if;
  if p_weight_kg is not null and (p_weight_kg < 1 or p_weight_kg > 40 or p_weight_kg <> round(p_weight_kg, 2)) then
    raise exception 'bad_weight' using errcode = '22023';
  end if;
  if p_head_cm is not null and (p_head_cm < 25 or p_head_cm > 60 or p_head_cm <> round(p_head_cm, 1)) then
    raise exception 'bad_head' using errcode = '22023';
  end if;
  if p_started_at is not null and p_started_at > now() + interval '1 minute' then
    raise exception 'future_time' using errcode = '22008';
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

  if p_height_cm is not null then v_detail := v_detail || jsonb_build_object('height_cm', p_height_cm); end if;
  if p_weight_kg is not null then v_detail := v_detail || jsonb_build_object('weight_kg', p_weight_kg); end if;
  if p_head_cm is not null then v_detail := v_detail || jsonb_build_object('head_cm', p_head_cm); end if;

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, 'growth', coalesce(p_started_at, now()), v_detail, v_memo, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_growth(uuid, numeric, numeric, numeric, timestamptz, text) from public, anon;
grant execute on function public.record_growth(uuid, numeric, numeric, numeric, timestamptz, text) to authenticated;

-- 되돌리기 (새 마이그레이션 …_revert_s24로 적용한다). 남긴 성장 기록은 records에 그대로 남는다
-- drop function if exists public.record_growth(uuid, numeric, numeric, numeric, timestamptz, text);
