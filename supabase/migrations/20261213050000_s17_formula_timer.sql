-- S17. 분유 시작 · 끝 (S16 start_timer · end_timer에 분유와 ml를 더한다)
-- 규칙
--  - 시작은 같은 집 구성원 누구나. 끝은 시작한 사람만 (S16과 같다, Q21-3)
--  - 끝낼 때 ml를 넣는다(Q21-5). ml는 1~1000 [가정]. 비우는 것("양 안 적음")은 S41b에서 화면에 더하므로 DB는 비움을 허용한다
--  - 모유에는 ml를 넣지 않는다. 분유에는 쪽이 없다
-- 쓰기 권한(정책 records_update_own_feed_timer, 칸 권한)은 S16에서 이미 breast · formula 둘 다 열어 두었다

-- ─────────────────────────────────────────────────────────────
-- 시작: kind formula를 받는다. 모유만 쪽이 필요하다
-- ─────────────────────────────────────────────────────────────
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

  -- 진행 중인 먹이기 타이머가 있으면 unique index가 막는다(23505 → 화면 "진행 중인 수유가 있어요")
  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, p_kind, v_at, v_detail, v_memo, auth.uid())
  returning id into v_id;

  return query select v_id, v_at;
end;
$$;

-- ─────────────────────────────────────────────────────────────
-- 끝: 분유면 ml를 detail.ml에 넣는다. 시작한 사람만
-- S16의 end_timer(uuid)는 지우고 ml 칸이 있는 것으로 바꾼다(앱은 같은 이름으로 부른다)
-- ─────────────────────────────────────────────────────────────
drop function if exists public.end_timer(uuid);

create function public.end_timer(p_record_id uuid, p_ml integer default null)
returns table (kind text, child_id uuid, started_at timestamptz, ended_at timestamptz, detail jsonb)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_kind text;
begin
  select r.kind into v_kind
  from public.records r
  where r.id = p_record_id
    and r.kind in ('breast', 'formula')
    and r.ended_at is null
    and r.deleted_at is null
    and r.created_by = auth.uid();
  if v_kind is null then
    raise exception 'timer_not_mine' using errcode = '42501';
  end if;

  if p_ml is not null and (v_kind <> 'formula' or p_ml < 1 or p_ml > 1000) then
    raise exception 'bad_ml' using errcode = '22023';
  end if;

  return query
  update public.records r
  set ended_at = greatest(now(), r.started_at),
      ended_by = auth.uid(),
      detail = case when p_ml is null then r.detail else r.detail || jsonb_build_object('ml', p_ml) end
  where r.id = p_record_id
  returning r.kind, r.child_id, r.started_at, r.ended_at, r.detail;
end;
$$;

revoke all on function public.end_timer(uuid, integer) from public, anon;
grant execute on function public.end_timer(uuid, integer) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S17, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s17`로 적용한다. S16 상태로 돌아간다
-- 주의: 이미 남은 분유 기록은 그대로 남는다. 진행 중인 분유는 먼저 끝내 둔다(되돌린 뒤에는 끝낼 수 있지만 ml는 못 넣는다)
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.end_timer(uuid, integer);
-- create function public.end_timer(p_record_id uuid)
-- returns table (kind text, child_id uuid, started_at timestamptz, ended_at timestamptz, detail jsonb)
-- language plpgsql security invoker set search_path = public
-- as $$
-- begin
--   return query
--   update public.records r
--   set ended_at = greatest(now(), r.started_at), ended_by = auth.uid()
--   where r.id = p_record_id and r.kind in ('breast', 'formula') and r.ended_at is null
--     and r.deleted_at is null and r.created_by = auth.uid()
--   returning r.kind, r.child_id, r.started_at, r.ended_at, r.detail;
--   if not found then raise exception 'timer_not_mine' using errcode = '42501'; end if;
-- end;
-- $$;
-- revoke all on function public.end_timer(uuid) from public, anon;
-- grant execute on function public.end_timer(uuid) to authenticated;
-- start_timer는 S16 파일(20261213040000_s16_breast_timer.sql)의 정의를 create or replace로 다시 적용한다
