-- S25. 활동 · 노트 기록 (record_activity, record_note)
-- 규칙 (Q22)
--  - 같은 집 구성원 누구나 남긴다(건강 정보가 아니므로 동의는 묻지 않는다). 남긴 사람은 로그인한 나 (S15 records_insert)
--  - 활동: detail.type bath 목욕 · play 놀이 · tummy 터미타임 · walk 산책·외출 · other 기타, detail.minutes 걸린 시간(선택, 1~720분 [가정])
--  - 노트: 글은 memo 칸(1~500자, S14 칸 제한과 같음)
--  - 미래 시각은 S14 records_guard가 막는다

create function public.record_activity(
  p_child_id uuid,
  p_type text,
  p_minutes integer default null,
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
  v_detail jsonb;
  v_id uuid;
  v_at timestamptz;
begin
  if p_type is null or p_type not in ('bath', 'play', 'tummy', 'walk', 'other') then
    raise exception 'bad_type' using errcode = '22023';
  end if;
  if p_minutes is not null and (p_minutes < 1 or p_minutes > 720) then
    raise exception 'bad_minutes' using errcode = '22023';
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  v_detail := jsonb_build_object('type', p_type);
  if p_minutes is not null then
    v_detail := v_detail || jsonb_build_object('minutes', p_minutes);
  end if;

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, 'activity', coalesce(p_started_at, now()), v_detail, v_memo, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

create function public.record_note(
  p_child_id uuid,
  p_text text,
  p_started_at timestamptz default null
)
returns table (record_id uuid, started_at timestamptz)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household uuid;
  v_text text := btrim(coalesce(p_text, ''));
  v_id uuid;
  v_at timestamptz;
begin
  if char_length(v_text) < 1 or char_length(v_text) > 500 then
    raise exception 'bad_text' using errcode = '22023';
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  insert into public.records (household_id, child_id, kind, started_at, memo, created_by)
  values (v_household, p_child_id, 'note', coalesce(p_started_at, now()), v_text, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_activity(uuid, text, integer, timestamptz, text) from public, anon;
grant execute on function public.record_activity(uuid, text, integer, timestamptz, text) to authenticated;
revoke all on function public.record_note(uuid, text, timestamptz) from public, anon;
grant execute on function public.record_note(uuid, text, timestamptz) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S25, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s25`로 적용한다
-- 주의: 이미 남은 활동 · 노트 기록은 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_activity(uuid, text, integer, timestamptz, text);
-- drop function if exists public.record_note(uuid, text, timestamptz);
