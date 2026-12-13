-- S16. 모유 수유 시작 · 쪽 바꾸기 · 끝 (start_timer · switch_side · end_timer)
-- 기록하기 시트의 수유 › 모유 칸에서 시작하고, 시작한 사람이 쪽을 바꾸고 끝낸다 (Q21)
-- 규칙
--  - 시작은 같은 집 구성원 누구나. 쪽 바꾸기 · 끝은 시작한 사람만 (Q3의 예외, Q21-3)
--  - 한 아이에게 진행 중인 먹이기 타이머는 하나뿐 (S14 records_one_feed_timer)
--  - 시각은 미래로 못 간다 (S14 records_guard, Q12)
--  - detail.sides: [{"side": "left"|"right", "at": 시각}] 쪽을 바꾼 순서대로 쌓는다
-- S17(분유)은 이 함수들에 kind formula와 ml을 더한다

-- ─────────────────────────────────────────────────────────────
-- 쓰기 권한
--  - 시작: detail 칸도 넣을 수 있게 한다(S15 records_insert 정책 그대로)
--  - 쪽 바꾸기 · 끝: 진행 중이고 내가 시작한 먹이기 타이머만 바꾼다
-- ─────────────────────────────────────────────────────────────
grant insert (detail) on public.records to authenticated;

create policy records_update_own_feed_timer on public.records
  for update to authenticated
  using (
    public.is_member(household_id)
    and created_by = auth.uid()
    and kind in ('breast', 'formula')
    and ended_at is null
    and deleted_at is null
  )
  with check (public.is_member(household_id) and created_by = auth.uid());

grant update (detail, ended_at, ended_by) on public.records to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 시작
--  p_kind: breast 모유 (S17에서 formula를 더한다)
--  p_side: left · right
--  p_started_at: 시작 시각. 비우면 지금
-- ─────────────────────────────────────────────────────────────
create function public.start_timer(
  p_child_id uuid,
  p_kind text,
  p_side text default null,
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
  v_at timestamptz := coalesce(p_started_at, now());
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('breast') then
    raise exception 'bad_kind' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('left', 'right') then
    raise exception 'bad_side' using errcode = '22023';
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  -- 진행 중인 먹이기 타이머가 있으면 unique index가 막는다(23505 → 화면 "진행 중인 수유가 있어요")
  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (
    v_household, p_child_id, p_kind, v_at,
    jsonb_build_object('sides', jsonb_build_array(jsonb_build_object('side', p_side, 'at', v_at))),
    v_memo, auth.uid()
  )
  returning id into v_id;

  return query select v_id, v_at;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 쪽 바꾸기: 지금 쪽의 반대쪽을 지금 시각으로 더한다
-- ─────────────────────────────────────────────────────────────
create function public.switch_side(p_record_id uuid)
returns table (side text)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_detail jsonb;
  v_next text;
begin
  select r.detail into v_detail
  from public.records r
  where r.id = p_record_id
    and r.kind = 'breast'
    and r.ended_at is null
    and r.deleted_at is null
    and r.created_by = auth.uid();
  if v_detail is null then
    raise exception 'timer_not_mine' using errcode = '42501';
  end if;

  v_next := case
    when v_detail -> 'sides' -> -1 ->> 'side' = 'left' then 'right'
    else 'left'
  end;

  update public.records r
  set detail = jsonb_set(
    r.detail, '{sides}',
    coalesce(r.detail -> 'sides', '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object('side', v_next, 'at', now()))
  )
  where r.id = p_record_id;

  return query select v_next;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 끝: 지금 시각으로 끝낸다. 시작한 사람만 (정책이 한 번 더 막는다)
-- ─────────────────────────────────────────────────────────────
create function public.end_timer(p_record_id uuid)
returns table (kind text, child_id uuid, started_at timestamptz, ended_at timestamptz, detail jsonb)
language plpgsql
security invoker
set search_path = public
as $$
begin
  return query
  update public.records r
  set ended_at = greatest(now(), r.started_at), ended_by = auth.uid()
  where r.id = p_record_id
    and r.kind in ('breast', 'formula')
    and r.ended_at is null
    and r.deleted_at is null
    and r.created_by = auth.uid()
  returning r.kind, r.child_id, r.started_at, r.ended_at, r.detail;

  if not found then
    raise exception 'timer_not_mine' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.start_timer(uuid, text, text, timestamptz, text) from public, anon;
revoke all on function public.switch_side(uuid) from public, anon;
revoke all on function public.end_timer(uuid) from public, anon;
grant execute on function public.start_timer(uuid, text, text, timestamptz, text) to authenticated;
grant execute on function public.switch_side(uuid) to authenticated;
grant execute on function public.end_timer(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S16, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s16`로 적용한다
-- 주의: 이미 남은 모유 기록은 그대로 남는다. 진행 중인 것은 끝낼 수 없게 되니 먼저 끝내 둔다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.end_timer(uuid);
-- drop function if exists public.switch_side(uuid);
-- drop function if exists public.start_timer(uuid, text, text, timestamptz, text);
-- revoke update (detail, ended_at, ended_by) on public.records from authenticated;
-- drop policy if exists records_update_own_feed_timer on public.records;
-- revoke insert (detail) on public.records from authenticated;
