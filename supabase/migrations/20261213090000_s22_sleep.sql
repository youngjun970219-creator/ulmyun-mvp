-- S22. 수면 시작 · 끝 (start_sleep · end_sleep)
-- 규칙 (Q22, 12/13 사용자 결정)
--  - 시작 · 끝 모두 같은 집 구성원 누구나. 시작한 사람 = created_by, 깬 걸 본 사람 = ended_by
--  - 한 아이에게 진행 중인 수면은 하나(S14 records_one_sleep_timer)
--  - 한 아이에게 진행 중인 먹이기(모유 · 분유)와 수면이 함께 돌지 않는다
--      · 수유 중에 수면을 시작하면 막는다(화면은 "수유를 먼저 끝낼까요?")
--      · 자는 중에 수유를 [먹는 중]으로 시작하면 잠을 그 시각에 끝낸다(12/13 사용자 결정). 끝낸 사람은 수유를 시작한 사람
--  - 미래 시각 · 끝이 시작보다 앞서는 것은 S14가 막는다

-- ── 함께 돌지 않게: 저장 전에 검사한다 ─────────────────────
create function public.records_no_feed_sleep_overlap()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.ended_at is null and new.deleted_at is null and new.kind in ('breast', 'formula', 'sleep') then
    if exists (
      select 1 from public.records r
      where r.child_id = new.child_id
        and r.id <> new.id
        and r.ended_at is null
        and r.deleted_at is null
        and (
          (new.kind = 'sleep' and r.kind in ('breast', 'formula'))
          or (new.kind in ('breast', 'formula') and r.kind = 'sleep')
        )
    ) then
      raise exception 'feed_sleep_overlap' using errcode = '23P01';
    end if;
  end if;
  return new;
end;
$$;

create trigger records_no_feed_sleep_overlap
  before insert or update on public.records
  for each row execute function public.records_no_feed_sleep_overlap();

-- ── 진행 중인 수면은 같은 집 누구나 끝낸다 ─────────────────────
create policy records_update_sleep_end on public.records
  for update to authenticated
  using (kind = 'sleep' and ended_at is null and deleted_at is null and public.is_member(household_id))
  with check (kind = 'sleep' and ended_by = auth.uid() and public.is_member(household_id));

-- ── 수면 시작 ─────────────────────
create function public.start_sleep(
  p_child_id uuid,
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
  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  -- 진행 중인 수면이 있으면 unique index가(23505), 진행 중인 수유가 있으면 위 검사가(23P01) 막는다
  insert into public.records (household_id, child_id, kind, started_at, memo, created_by)
  values (v_household, p_child_id, 'sleep', v_at, v_memo, auth.uid())
  returning id into v_id;

  return query select v_id, v_at;
end;
$$;

-- ── 수면 끝 ([깼어요]) ─────────────────────
create function public.end_sleep(p_record_id uuid)
returns table (child_id uuid, started_at timestamptz, ended_at timestamptz, created_by uuid)
language plpgsql
security invoker
set search_path = public
as $$
begin
  return query
  update public.records r
  set ended_at = greatest(now(), r.started_at), ended_by = auth.uid()
  where r.id = p_record_id and r.kind = 'sleep' and r.ended_at is null and r.deleted_at is null
  returning r.child_id, r.started_at, r.ended_at, r.created_by;
  if not found then
    raise exception 'sleep_not_running' using errcode = '42501';
  end if;
end;
$$;

-- ── 수유 시작: 자는 중이면 잠을 그 시각에 먼저 끝낸다 (S17 정의에 한 단계 더함) ─────────────────────
create or replace function public.start_timer(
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
  v_detail jsonb := '{}'::jsonb;
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('breast', 'formula') then
    raise exception 'bad_kind' using errcode = '22023';
  end if;
  if p_kind = 'breast' then
    if p_side is null or p_side not in ('left', 'right') then
      raise exception 'bad_side' using errcode = '22023';
    end if;
    v_detail := jsonb_build_object('sides', jsonb_build_array(jsonb_build_object('side', p_side, 'at', v_at)));
  elsif p_side is not null then
    raise exception 'bad_side' using errcode = '22023';
  end if;

  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  -- 진행 중인 먹이기 타이머가 있으면 아래 insert를 unique index가 막는다(23505). 그때는 잠도 그대로 둔다
  if exists (
    select 1 from public.records r
    where r.child_id = p_child_id and r.kind in ('breast', 'formula')
      and r.ended_at is null and r.deleted_at is null
  ) then
    raise exception 'feed_running' using errcode = '23505';
  end if;

  -- 자는 중이면 수유를 시작한 시각에 잠을 끝낸다(시작보다 앞이면 잠든 시각에) (S22, 12/13 사용자 결정)
  update public.records r
  set ended_at = greatest(v_at, r.started_at), ended_by = auth.uid()
  where r.child_id = p_child_id and r.kind = 'sleep' and r.ended_at is null and r.deleted_at is null;

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, p_kind, v_at, v_detail, v_memo, auth.uid())
  returning id into v_id;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.start_sleep(uuid, timestamptz, text) from public, anon;
grant execute on function public.start_sleep(uuid, timestamptz, text) to authenticated;
revoke all on function public.end_sleep(uuid) from public, anon;
grant execute on function public.end_sleep(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S22, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s22`로 적용한다
-- 주의: 이미 남은 수면 기록은 그대로 남는다. start_timer는 S17 정의로 돌아간다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.start_sleep(uuid, timestamptz, text);
-- drop function if exists public.end_sleep(uuid);
-- drop policy if exists records_update_sleep_end on public.records;
-- drop trigger if exists records_no_feed_sleep_overlap on public.records;
-- drop function if exists public.records_no_feed_sleep_overlap();
-- (그다음 20261213050000_s17_formula_timer.sql의 create or replace function public.start_timer(...)를 그대로 다시 적용한다)
