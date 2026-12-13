-- S15. 이유식·밥·간식 기록 (record_feed)
-- 넘겨받는 사람이 먹인 직후 남긴다. 기록 저장과 준비된 이유식 1개 줄이기를 한 번에 한다
-- 규칙
--  - 같은 집 구성원 누구나 남긴다. 남긴 사람은 로그인한 나 자신 (slices.md 공통 규칙, Q3)
--  - 미래 시각은 막는다 (S14 records_guard, Q12)
--  - 준비된 이유식이 0개면 막는다. 하나가 실패하면 둘 다 취소된다

-- ─────────────────────────────────────────────────────────────
-- 쓰기 권한: 같은 집 구성원만, 남긴 사람은 나 자신
-- ─────────────────────────────────────────────────────────────
create policy records_insert on public.records
  for insert to authenticated
  with check (public.is_member(household_id) and created_by = auth.uid());

-- 칸 단위로 필요한 것만 쓰게 한다(고치기·끝·지우기 칸은 각 슬라이스에서 더한다)
grant insert (household_id, child_id, kind, started_at, prepared_food_id, menu, memo, created_by)
  on public.records to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 기록 저장 + 이유식 1개 줄이기
--  p_kind: puree 이유식 · meal 밥 · snack 간식
--  p_prepared_food_id: 준비된 이유식을 골랐을 때만 (이유식만)
--  p_menu: 밥·간식·직접 쓴 메뉴. 이유식을 고르면 비워도 그 이름을 적는다(홈 먹이기 칸이 menu를 읽는다)
--  p_started_at: 먹인 시각. 비우면 지금
-- 로그인한 사람 권한으로 돈다(security invoker). 위 정책과 S12 prepared_foods 정책을 그대로 따른다
-- ─────────────────────────────────────────────────────────────
create function public.record_feed(
  p_child_id uuid,
  p_kind text,
  p_prepared_food_id uuid default null,
  p_menu text default null,
  p_started_at timestamptz default null,
  p_memo text default null
)
returns table (record_id uuid, menu text)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household uuid;
  v_food_name text;
  v_menu text := nullif(btrim(coalesce(p_menu, '')), '');
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_id uuid;
begin
  if p_kind is null or p_kind not in ('puree', 'meal', 'snack') then
    raise exception 'bad_kind' using errcode = '22023';
  end if;

  -- 같은 집 아이인지(보기 권한이 없으면 찾지 못한다)
  select c.household_id into v_household
  from public.children c
  where c.id = p_child_id and c.deleted_at is null;
  if v_household is null then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  if p_prepared_food_id is not null then
    if p_kind <> 'puree' then
      raise exception 'food_only_for_puree' using errcode = '22023';
    end if;
    -- 0개면 줄이지 않고 막는다
    update public.prepared_foods f
    set count = f.count - 1, updated_at = now()
    where f.id = p_prepared_food_id
      and f.household_id = v_household
      and f.deleted_at is null
      and f.count > 0
    returning f.name into v_food_name;
    if v_food_name is null then
      raise exception 'food_empty' using errcode = 'P0001';
    end if;
    v_menu := coalesce(v_menu, v_food_name);
  end if;

  insert into public.records (
    household_id, child_id, kind, started_at, prepared_food_id, menu, memo, created_by
  ) values (
    v_household, p_child_id, p_kind, coalesce(p_started_at, now()),
    p_prepared_food_id, v_menu, v_memo, auth.uid()
  )
  returning id into v_id;

  return query select v_id, v_menu;
end;
$$;

revoke all on function public.record_feed(uuid, text, uuid, text, timestamptz, text) from public, anon;
grant execute on function public.record_feed(uuid, text, uuid, text, timestamptz, text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S15, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s15`로 적용한다
-- 주의: 이미 남은 기록(records)과 줄어든 이유식 개수는 그대로 남는다. 기록까지 지우려면 따로 묻고 지운다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_feed(uuid, text, uuid, text, timestamptz, text);
-- revoke insert on public.records from authenticated;
-- drop policy if exists records_insert on public.records;
