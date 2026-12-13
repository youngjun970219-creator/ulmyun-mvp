-- S41b. 수유 [다 먹었어요]: 이미 다 먹인 모유 · 분유를 시작 · 끝 한 번에 남긴다 (record_finished_feed)
-- 표는 바꾸지 않는다(records.started_at · ended_at). 끝 칸을 처음부터 넣을 권한과 저장 함수만 더한다
-- 규칙 (Q21, Q22, Q34)
--  - 같은 집 구성원 누구나. 남긴 사람 · 끝낸 사람은 나 자신
--  - 진행 중 기록이 아니므로 "한 아이에 진행 중 하나" 규칙(records_one_feed_timer)과 부딪히지 않는다
--  - 모유: 쪽 left · right · both. 분유: ml 1~1000, 비우면 "양 안 적음"(detail.ml 없음)
--  - 미래 시각, 끝이 시작보다 앞서는 것은 S14가 막는다

grant insert (ended_at, ended_by) on public.records to authenticated;

create function public.record_finished_feed(
  p_child_id uuid,
  p_kind text,
  p_side text,
  p_started_at timestamptz,
  p_ended_at timestamptz,
  p_ml integer default null,
  p_memo text default null
)
returns table (record_id uuid)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household uuid;
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_detail jsonb := '{}'::jsonb;
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('breast', 'formula') then
    raise exception 'bad_kind' using errcode = '22023';
  end if;
  if p_started_at is null or p_ended_at is null then
    raise exception 'bad_time' using errcode = '22023';
  end if;

  if p_kind = 'breast' then
    if p_side = 'both' then
      v_detail := jsonb_build_object(
        'both', true,
        'sides', jsonb_build_array(
          jsonb_build_object('side', 'left', 'at', p_started_at),
          jsonb_build_object('side', 'right', 'at', p_started_at)
        )
      );
    elsif p_side in ('left', 'right') then
      v_detail := jsonb_build_object('sides', jsonb_build_array(jsonb_build_object('side', p_side, 'at', p_started_at)));
    else
      raise exception 'bad_side' using errcode = '22023';
    end if;
    if p_ml is not null then
      raise exception 'bad_ml' using errcode = '22023';
    end if;
  else
    if p_side is not null then
      raise exception 'bad_side' using errcode = '22023';
    end if;
    if p_ml is not null then
      if p_ml < 1 or p_ml > 1000 then
        raise exception 'bad_ml' using errcode = '22023';
      end if;
      v_detail := jsonb_build_object('ml', p_ml);
    end if;
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  insert into public.records (
    household_id, child_id, kind, started_at, ended_at, ended_by, detail, memo, created_by
  ) values (
    v_household, p_child_id, p_kind, p_started_at, p_ended_at, auth.uid(), v_detail, v_memo, auth.uid()
  )
  returning id into v_id;

  return query select v_id;
end;
$$;

revoke all on function public.record_finished_feed(uuid, text, text, timestamptz, timestamptz, integer, text) from public, anon;
grant execute on function public.record_finished_feed(uuid, text, text, timestamptz, timestamptz, integer, text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S41b, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s41b`로 적용한다
-- 주의: 이미 남은 [다 먹었어요] 기록은 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_finished_feed(uuid, text, text, timestamptz, timestamptz, integer, text);
-- revoke insert (ended_at, ended_by) on public.records from authenticated;
