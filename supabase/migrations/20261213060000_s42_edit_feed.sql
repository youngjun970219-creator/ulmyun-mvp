-- S42. 먹이기 기록 고치기 (edit_feed) — 같은 기록 알림의 [그 기록 고치기]가 연다 (12/13 Q48)
-- 같은 기록 찾기 자체는 S14의 보기 권한만 쓴다(DB 변경 없음). 이 파일은 고치기 시트를 위한 것이다
-- 규칙 (Q11, Q21-3)
--  - 구성원 누구나 언제든 고친다: 이유식 · 밥 · 간식, 끝난 모유 · 분유
--  - 진행 중인 모유 · 분유는 시작한 사람만 고친다(S16 records_update_own_feed_timer). 고치기로 끝내지는 못한다
--  - 종류 · 아이 · 준비된 이유식은 고치지 않는다(종류 바꾸기 · 지우기는 S26 · S21)
--  - 미래 시각, 끝이 시작보다 앞서는 것은 S14가 막는다
--  - 누가 언제 고쳤는지는 edited_by · edited_at에만 남긴다

-- ─────────────────────────────────────────────────────────────
-- 쓰기 권한
-- ─────────────────────────────────────────────────────────────
create policy records_update_feed_member on public.records
  for update to authenticated
  using (
    public.is_member(household_id)
    and deleted_at is null
    and (
      kind in ('puree', 'meal', 'snack')
      or (kind in ('breast', 'formula') and ended_at is not null)
    )
  )
  with check (
    public.is_member(household_id)
    and deleted_at is null
    and (
      (kind in ('puree', 'meal', 'snack') and ended_at is null)
      or (kind in ('breast', 'formula') and ended_at is not null)
    )
    and (edited_by is null or edited_by = auth.uid())
  );

grant update (started_at, menu, memo, edited_by, edited_at) on public.records to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 고치기
--  p_started_at: 먹인 시각(시작). p_ended_at: 끝난 모유 · 분유만
--  p_menu: 이유식 · 밥 · 간식 중 준비된 이유식을 고르지 않은 기록만(비우면 메뉴 없음)
--  p_ml: 끝난 분유만 1~1000. 비우면 그대로
-- ─────────────────────────────────────────────────────────────
create function public.edit_feed(
  p_record_id uuid,
  p_started_at timestamptz,
  p_ended_at timestamptz default null,
  p_menu text default null,
  p_ml integer default null,
  p_memo text default null
)
returns table (record_id uuid, child_id uuid)
language plpgsql
security invoker
set search_path = public
as $$
declare
  r public.records%rowtype;
  v_menu text := nullif(btrim(coalesce(p_menu, '')), '');
  v_memo text := nullif(btrim(coalesce(p_memo, '')), '');
  v_detail jsonb;
begin
  select * into r from public.records
  where id = p_record_id and deleted_at is null
    and kind in ('puree', 'meal', 'snack', 'breast', 'formula');
  if r.id is null then
    raise exception 'record_not_found' using errcode = '42501';
  end if;
  if p_started_at is null then
    raise exception 'bad_time' using errcode = '22023';
  end if;

  v_detail := r.detail;
  if r.kind in ('puree', 'meal', 'snack') then
    if p_ended_at is not null or p_ml is not null then
      raise exception 'bad_field' using errcode = '22023';
    end if;
    -- 준비된 이유식에서 고른 기록은 이름을 그대로 둔다(개수와 어긋나지 않게)
    if r.prepared_food_id is not null then
      v_menu := r.menu;
    end if;
  else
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
      edited_by = auth.uid(),
      edited_at = now()
  where t.id = p_record_id;

  -- 정책이 막으면(진행 중인 남의 수유 등) 바뀐 줄이 없다
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  return query select r.id, r.child_id;
end;
$$;

revoke all on function public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text) from public, anon;
grant execute on function public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S42, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s42`로 적용한다
-- 주의: 이미 고친 기록의 내용과 edited_by · edited_at은 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.edit_feed(uuid, timestamptz, timestamptz, text, integer, text);
-- revoke update (started_at, menu, memo, edited_by, edited_at) on public.records from authenticated;
-- drop policy if exists records_update_feed_member on public.records;
