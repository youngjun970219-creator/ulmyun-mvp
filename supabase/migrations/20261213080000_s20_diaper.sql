-- S20. 기저귀 기록 (record_diaper)
-- 규칙 (Q14, Q22)
--  - 같은 집 구성원 중 건강 정보에 동의한 사람만 남긴다. 보기는 구성원 모두(S14 그대로)
--  - 건강 정보 기록(기저귀 · 투약 · 체온 · 성장)은 동의한 사람만 넣는다: 함께 걸리는 정책(restrictive)으로 막는다
--  - detail: type 소변 pee · 대변 poo · 둘 다 both / color 노랑 yellow · 초록 green · 갈색 brown · 기타 other (선택)
--    / texture 묽음 loose · 보통 normal · 단단함 hard (선택). 색 · 상태는 대변 · 둘 다일 때만
--  - 판정하지 않는다. 고른 것만 남긴다
--  - 미래 시각은 S14가 막는다

create function public.has_health_consent()
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1 from public.members m
    where m.user_id = auth.uid() and m.health_consent
  );
$$;

create policy records_insert_health on public.records
  as restrictive
  for insert to authenticated
  with check (
    kind not in ('diaper', 'medicine', 'temperature', 'growth')
    or public.has_health_consent()
  );

create function public.record_diaper(
  p_child_id uuid,
  p_type text,
  p_color text default null,
  p_texture text default null,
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
  if p_type is null or p_type not in ('pee', 'poo', 'both') then
    raise exception 'bad_type' using errcode = '22023';
  end if;
  if p_color is not null and (p_type = 'pee' or p_color not in ('yellow', 'green', 'brown', 'other')) then
    raise exception 'bad_color' using errcode = '22023';
  end if;
  if p_texture is not null and (p_type = 'pee' or p_texture not in ('loose', 'normal', 'hard')) then
    raise exception 'bad_texture' using errcode = '22023';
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

  v_detail := jsonb_strip_nulls(jsonb_build_object('type', p_type, 'color', p_color, 'texture', p_texture));

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, 'diaper', coalesce(p_started_at, now()), v_detail, v_memo, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_diaper(uuid, text, text, text, timestamptz, text) from public, anon;
grant execute on function public.record_diaper(uuid, text, text, text, timestamptz, text) to authenticated;
revoke all on function public.has_health_consent() from public, anon;
grant execute on function public.has_health_consent() to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S20, 12/13 점검표 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s20`로 적용한다
-- 주의: 이미 남은 기저귀 기록은 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_diaper(uuid, text, text, text, timestamptz, text);
-- drop policy if exists records_insert_health on public.records;
-- drop function if exists public.has_health_consent();
