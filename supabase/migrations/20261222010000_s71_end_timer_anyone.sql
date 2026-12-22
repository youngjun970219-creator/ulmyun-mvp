-- S71. 진행 중인 모유 · 분유의 [끝]을 집 구성원 누구나 (12/22 사용자 결정, Q21-3을 바꿈)
-- 시작한 사람이 [끝]을 잊으면 넘겨받은 사람이 대신 끝낸다. 누가 끝냈는지는 ended_by에 남는다
-- DB 안의 마이그레이션 이름은 s70_end_timer_anyone이다 (번호를 S71로 바꾸기 전에 적용했다)
-- 규칙
--  - 같은 집 구성원만. 쪽 바꾸기(switch_side)는 그대로 시작한 사람만
--  - 정책을 넓히지 않고 이 함수만 security definer로 바꾼다: 남이 시작한 기록에서 바뀌는 칸은
--    ended_at · ended_by · detail.ml 셋뿐이다
--  - 두 사람이 함께 눌러도 먼저 끝낸 것만 남는다(ended_at이 빈 줄만 바꾼다)
--  - created_by를 함께 돌려준다: 알림에 "누가 시작한 것을 누가 끝냈는지"를 쓰려고

drop function if exists public.end_timer(uuid, integer);

create function public.end_timer(p_record_id uuid, p_ml integer default null)
returns table (
  kind text, child_id uuid, started_at timestamptz, ended_at timestamptz, detail jsonb, created_by uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_household uuid;
begin
  select r.kind, r.household_id into v_kind, v_household
  from public.records r
  where r.id = p_record_id
    and r.kind in ('breast', 'formula')
    and r.ended_at is null
    and r.deleted_at is null;
  if v_kind is null or not public.is_member(v_household) then
    raise exception 'timer_not_running' using errcode = '42501';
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
    and r.ended_at is null
    and r.deleted_at is null
  returning r.kind, r.child_id, r.started_at, r.ended_at, r.detail, r.created_by;

  if not found then
    raise exception 'timer_not_running' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.end_timer(uuid, integer) from public, anon;
grant execute on function public.end_timer(uuid, integer) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S71)
-- 쓰는 법: 코드를 먼저 되돌려 배포한 뒤, 아래 주석을 풀어 새 마이그레이션 `…_revert_s71`으로 적용한다
-- (이미 대신 끝낸 기록은 그대로 남는다)
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.end_timer(uuid, integer);
-- 그다음 S17 파일(20261213050000_s17_formula_timer.sql)의 end_timer 정의와 revoke · grant 두 줄을 다시 적용한다
