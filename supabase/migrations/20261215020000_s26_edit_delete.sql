-- S26 오늘 기록 보기 · 고치기 · 지우기 (12/15)
--   ① edit_feed(): 준비된 이유식에서 고른 기록은 다른 준비된 이유식으로 바꿀 수 있다
--      (12/15 사용자 결정 "다른 이유식으로 바꾸기": 원래 이유식 개수 +1, 새로 고른 이유식 -1, 메뉴 이름도 바뀐다)
--   ② edit_record(): 먹이기 말고 다른 기록(기저귀 · 잠 · 약 · 체온 · 성장 · 활동 · 노트)의 모든 칸을 고친다
--      (12/15 사용자 결정 "모든 칸 고치기"). 확인 범위는 저장 함수(record_* · start_sleep)와 같다
--   ③ delete_record(): 지운 표시(deleted_at). 준비된 이유식에서 고른 이유식 기록이면 개수 +1
--   권한: 같은 집 구성원 누구나, 언제든(Q11). 기저귀 · 약 · 체온 · 성장은 건강 정보에 동의한 사람만(Q14).
--   진행 중인 모유 · 분유는 시작한 사람만 지운다(Q21-3과 같게) [가정]. 알림은 보내지 않는다.
--   ② · ③은 기존 records 수정 정책이 먹이기 · 잠 끝만 열어 두어서, 정책을 넓히는 대신 security definer 함수 안에서
--   같은 집(is_member) · 건강 동의를 직접 확인한다.

-- ① edit_feed: 준비된 이유식 바꾸기 칸(p_prepared_food_id)을 더한다.
--    records.prepared_food_id는 로그인 사용자에게 수정 권한이 없는 칸이라(개수와 어긋나지 않게) security definer로 바꾸고,
--    전에 정책이 하던 확인(같은 집 · 진행 중인 모유 · 분유는 시작한 사람만)을 함수 안에서 직접 한다
drop function public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text);

create function public.edit_feed(
  p_record_id uuid,
  p_started_at timestamptz,
  p_ended_at timestamptz default null,
  p_menu text default null,
  p_ml integer default null,
  p_memo text default null,
  p_prepared_food_id uuid default null
)
returns table (record_id uuid, child_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.records%rowtype;
  v_menu text := nullif(btrim(coalesce(p_menu, '')), '');
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_detail jsonb;
  v_food uuid;
  v_food_name text;
begin
  select * into r from public.records
  where id = p_record_id and deleted_at is null
    and kind in ('puree', 'meal', 'snack', 'breast', 'formula');
  if r.id is null or not public.is_member(r.household_id) then
    raise exception 'record_not_found' using errcode = '42501';
  end if;
  -- 진행 중인 모유 · 분유는 시작한 사람만 (Q21-3)
  if r.kind in ('breast', 'formula') and r.ended_at is null and r.created_by <> auth.uid() then
    raise exception 'running_not_mine' using errcode = '42501';
  end if;
  if p_started_at is null then
    raise exception 'bad_time' using errcode = '22023';
  end if;
  if p_started_at > now() + interval '1 minute'
     or (p_ended_at is not null and p_ended_at > now() + interval '1 minute') then
    raise exception 'future_time' using errcode = '22008';
  end if;

  v_detail := r.detail;
  v_food := r.prepared_food_id;
  if r.kind in ('puree', 'meal', 'snack') then
    if p_ended_at is not null or p_ml is not null then
      raise exception 'bad_field' using errcode = '22023';
    end if;
    if r.prepared_food_id is not null then
      -- 준비된 이유식에서 고른 기록: 이름은 이유식 이름 그대로. 다른 이유식을 고르면 개수를 옮긴다
      v_menu := r.menu;
      if p_prepared_food_id is not null and p_prepared_food_id <> r.prepared_food_id then
        update public.prepared_foods f
        set count = f.count - 1, updated_at = now()
        where f.id = p_prepared_food_id
          and f.household_id = r.household_id
          and f.deleted_at is null
          and f.count > 0
        returning f.name into v_food_name;
        if v_food_name is null then
          raise exception 'food_empty' using errcode = 'P0001';
        end if;
        update public.prepared_foods f
        set count = f.count + 1, updated_at = now()
        where f.id = r.prepared_food_id and f.deleted_at is null;
        v_food := p_prepared_food_id;
        v_menu := v_food_name;
      end if;
    elsif p_prepared_food_id is not null then
      raise exception 'bad_field' using errcode = '22023';
    end if;
  else
    if p_prepared_food_id is not null then
      raise exception 'bad_field' using errcode = '22023';
    end if;
    v_menu := r.menu;
    -- 끝난 것만 끝 시각을 받는다. 진행 중이면 비워야 한다(끝은 [끝] 버튼으로)
    if (r.ended_at is null) <> (p_ended_at is null) then
      raise exception 'bad_end' using errcode = '22023';
    end if;
    if p_ml is not null then
      if r.kind <> 'formula' or r.ended_at is null or p_ml < 1 or p_ml > 1000 then
        raise exception 'bad_ml' using errcode = '22023';
      end if;
      v_detail := v_detail || jsonb_build_object('ml', p_ml);
    end if;
    -- 모유: 처음 쪽의 시각을 새 시작 시각에 맞춘다
    if r.kind = 'breast' and jsonb_typeof(v_detail -> 'sides') = 'array'
       and jsonb_array_length(v_detail -> 'sides') > 0 then
      v_detail := jsonb_set(v_detail, '{sides,0,at}', to_jsonb(p_started_at));
    end if;
  end if;

  update public.records t
  set started_at = p_started_at,
      ended_at = case when r.kind in ('breast', 'formula') then p_ended_at else t.ended_at end,
      menu = v_menu,
      memo = v_memo,
      detail = v_detail,
      prepared_food_id = v_food,
      edited_by = auth.uid(),
      edited_at = now()
  where t.id = p_record_id;

  return query select r.id, r.child_id;
end;
$$;

revoke all on function public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text, uuid) from public, anon;
grant execute on function public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text, uuid) to authenticated;

-- ② edit_record: 먹이기 말고 다른 기록 고치기. p_detail은 그 종류의 칸(저장 함수와 같은 이름)
create function public.edit_record(
  p_record_id uuid,
  p_started_at timestamptz,
  p_ended_at timestamptz default null,
  p_detail jsonb default '{}'::jsonb,
  p_memo text default null
)
returns table (record_id uuid, child_id uuid, kind text)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.records%rowtype;
  d jsonb := coalesce(p_detail, '{}'::jsonb);
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_detail jsonb;
  v_type text;
  v_text text;
  v_num numeric;
  v_int integer;
begin
  select * into r from public.records t
  where t.id = p_record_id and t.deleted_at is null
    and t.kind in ('diaper', 'sleep', 'activity', 'medicine', 'temperature', 'growth', 'note');
  if r.id is null or not public.is_member(r.household_id) then
    raise exception 'record_not_found' using errcode = '42501';
  end if;
  if r.kind in ('diaper', 'medicine', 'temperature', 'growth') and not public.has_health_consent() then
    raise exception 'health_consent_required' using errcode = '42501';
  end if;
  if jsonb_typeof(d) <> 'object' then
    raise exception 'bad_detail' using errcode = '22023';
  end if;

  -- 시각: 미래는 막는다. 끝 시각은 끝난 잠만, 시작보다 뒤
  if p_started_at is null then
    raise exception 'bad_time' using errcode = '22023';
  end if;
  if p_started_at > now() + interval '1 minute'
     or (p_ended_at is not null and p_ended_at > now() + interval '1 minute') then
    raise exception 'future_time' using errcode = '22008';
  end if;
  if r.kind = 'sleep' then
    if (r.ended_at is null) <> (p_ended_at is null) then
      raise exception 'bad_end' using errcode = '22023';
    end if;
    if p_ended_at is not null and p_ended_at < p_started_at then
      raise exception 'end_before_start' using errcode = '23514';
    end if;
  elsif p_ended_at is not null then
    raise exception 'bad_end' using errcode = '22023';
  end if;

  v_detail := r.detail;
  if r.kind = 'diaper' then
    v_type := d ->> 'type';
    if v_type is null or v_type not in ('pee', 'poo', 'both') then
      raise exception 'bad_type' using errcode = '22023';
    end if;
    if d ->> 'color' is not null and (v_type = 'pee' or d ->> 'color' not in ('yellow', 'green', 'brown', 'other')) then
      raise exception 'bad_color' using errcode = '22023';
    end if;
    if d ->> 'texture' is not null and (v_type = 'pee' or d ->> 'texture' not in ('loose', 'normal', 'hard')) then
      raise exception 'bad_texture' using errcode = '22023';
    end if;
    if coalesce((d ->> 'blood')::boolean, false) and v_type = 'pee' then
      raise exception 'bad_blood' using errcode = '22023';
    end if;
    v_detail := jsonb_strip_nulls(jsonb_build_object(
      'type', v_type, 'color', d ->> 'color', 'texture', d ->> 'texture',
      'blood', case when coalesce((d ->> 'blood')::boolean, false) then true end
    ));
  elsif r.kind = 'activity' then
    v_type := d ->> 'type';
    if v_type is null or v_type not in ('bath', 'play', 'tummy', 'walk', 'other') then
      raise exception 'bad_type' using errcode = '22023';
    end if;
    v_int := (d ->> 'minutes')::integer;
    if v_int is not null and (v_int < 1 or v_int > 720) then
      raise exception 'bad_minutes' using errcode = '22023';
    end if;
    v_detail := jsonb_strip_nulls(jsonb_build_object('type', v_type, 'minutes', v_int));
  elsif r.kind = 'medicine' then
    v_text := btrim(coalesce(d ->> 'name', ''));
    v_num := (d ->> 'amount')::numeric;
    if char_length(v_text) < 1 or char_length(v_text) > 20 then
      raise exception 'bad_name' using errcode = '22023';
    end if;
    if v_num is null or v_num <= 0 or v_num > 1000 or v_num <> round(v_num, 2) then
      raise exception 'bad_amount' using errcode = '22023';
    end if;
    if d ->> 'unit' is null or d ->> 'unit' not in ('ml', 'mg', 'tablet', 'packet', 'drop') then
      raise exception 'bad_unit' using errcode = '22023';
    end if;
    -- 다른 칸(투약 간격 등, Q51)은 그대로 둔다
    v_detail := coalesce(r.detail, '{}'::jsonb)
      || jsonb_build_object('name', v_text, 'amount', v_num, 'unit', d ->> 'unit');
  elsif r.kind = 'temperature' then
    v_num := (d ->> 'celsius')::numeric;
    if v_num is null or v_num < 34 or v_num > 43 or v_num <> round(v_num, 1) then
      raise exception 'bad_celsius' using errcode = '22023';
    end if;
    v_detail := jsonb_build_object('celsius', v_num);
  elsif r.kind = 'growth' then
    if d ->> 'height_cm' is null and d ->> 'weight_kg' is null and d ->> 'head_cm' is null then
      raise exception 'growth_empty' using errcode = '22023';
    end if;
    v_num := (d ->> 'height_cm')::numeric;
    if v_num is not null and (v_num < 30 or v_num > 130 or v_num <> round(v_num, 1)) then
      raise exception 'bad_height' using errcode = '22023';
    end if;
    v_num := (d ->> 'weight_kg')::numeric;
    if v_num is not null and (v_num < 1 or v_num > 40 or v_num <> round(v_num, 2)) then
      raise exception 'bad_weight' using errcode = '22023';
    end if;
    v_num := (d ->> 'head_cm')::numeric;
    if v_num is not null and (v_num < 25 or v_num > 60 or v_num <> round(v_num, 1)) then
      raise exception 'bad_head' using errcode = '22023';
    end if;
    v_detail := jsonb_strip_nulls(jsonb_build_object(
      'height_cm', (d ->> 'height_cm')::numeric,
      'weight_kg', (d ->> 'weight_kg')::numeric,
      'head_cm', (d ->> 'head_cm')::numeric
    ));
  elsif r.kind = 'note' then
    -- 노트는 글을 memo 칸에 둔다(record_note와 같게)
    if v_memo is null or char_length(v_memo) > 500 then
      raise exception 'bad_text' using errcode = '22023';
    end if;
  end if;
  -- sleep: 시각 · 메모만

  update public.records t
  set started_at = p_started_at,
      ended_at = case when r.kind = 'sleep' then p_ended_at else t.ended_at end,
      detail = v_detail,
      memo = v_memo,
      edited_by = auth.uid(),
      edited_at = now()
  where t.id = r.id;

  return query select r.id, r.child_id, r.kind;
exception
  when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'bad_detail' using errcode = '22023';
end;
$$;

revoke all on function public.edit_record(uuid, timestamptz, timestamptz, jsonb, text) from public, anon;
grant execute on function public.edit_record(uuid, timestamptz, timestamptz, jsonb, text) to authenticated;

-- ③ delete_record: 지운 표시. 이유식 개수 되돌리기
create function public.delete_record(p_record_id uuid)
returns table (record_id uuid, child_id uuid, kind text, started_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.records%rowtype;
begin
  select * into r from public.records t
  where t.id = p_record_id and t.deleted_at is null;
  if r.id is null or not public.is_member(r.household_id) then
    raise exception 'record_not_found' using errcode = '42501';
  end if;
  if r.kind in ('diaper', 'medicine', 'temperature', 'growth') and not public.has_health_consent() then
    raise exception 'health_consent_required' using errcode = '42501';
  end if;
  if r.kind in ('breast', 'formula', 'pump') and r.ended_at is null and r.created_by <> auth.uid() then
    raise exception 'running_not_mine' using errcode = '42501';
  end if;

  update public.records t
  set deleted_at = now(), edited_by = auth.uid(), edited_at = now()
  where t.id = r.id;

  if r.kind = 'puree' and r.prepared_food_id is not null then
    update public.prepared_foods f
    set count = f.count + 1, updated_at = now()
    where f.id = r.prepared_food_id and f.deleted_at is null;
  end if;

  return query select r.id, r.child_id, r.kind, r.started_at;
end;
$$;

revoke all on function public.delete_record(uuid) from public, anon;
grant execute on function public.delete_record(uuid) to authenticated;

-- 되돌리기 (새 마이그레이션 …_revert_s26로 적용한다). 지운 표시 · 고친 값은 records에 그대로 남는다
-- drop function if exists public.delete_record(uuid);
-- drop function if exists public.edit_record(uuid, timestamptz, timestamptz, jsonb, text);
-- drop function if exists public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text, uuid);
-- 그리고 20261213060000_s42_edit_feed.sql의 edit_feed(6칸)를 다시 만든다
