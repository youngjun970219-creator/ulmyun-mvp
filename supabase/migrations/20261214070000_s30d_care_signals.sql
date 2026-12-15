-- S30d. 진료 신호 카드와 돌봄 사실 표 (decisions.md Q51, 12/14)
-- 만드는 것
--   1. care_signals: 진료 신호 규칙(공용). 판정은 서버 코드(lib/care-signals.ts)가 이 표의 숫자로 한다. AI는 판정하지 않는다
--   2. care_facts: 집에서 돌보는 팁의 "사실"(공용). 공식 문장을 옮기지 않고 사실만 직접 쓴 말로 넣는다(Q51, 공공누리 제4유형)
--      AI 편지 칸 2는 checked_on이 있는 줄만 받는다(사용자가 원문과 대조한 뒤)
--   3. record_temperature(): 체온 저장(°C 소수 한 자리). 잰 곳은 받지 않는다(12/14 사용자 결정, Q51)
--   4. record_diaper(): 대변 · 둘 다에 "피 · 점액이 보여요"(blood) 칸을 더한다(12/14 사용자 결정)
-- 출처: 질병관리청 국가건강정보포털 「소아 발열 대처법」(cntnts_sn=6951, 2026-09-29 업데이트),
--       「대변 이상」(cntnts_sn=5722), 「급성 바이러스 위장관염」(cntnts_sn=6756)

-- 1. 진료 신호 규칙
create table public.care_signals (
  code text primary key,
  level text not null check (level in ('emergency', 'visit')), -- emergency 응급실 안내 · visit 진료 안내
  kind text not null check (kind in ('temperature', 'fever_days', 'wet_gap', 'blood_stool')),
  from_month int not null default 0 check (from_month >= 0),
  to_month int check (to_month is null or to_month >= from_month),
  threshold numeric, -- temperature ℃ · fever_days 일 · wet_gap 시간 · blood_stool 없음
  message text not null check (btrim(message) <> ''),
  source_name text not null,
  source_url text not null check (source_url like 'https://%'),
  source_updated date,
  created_at timestamptz not null default now(),
  check ((kind = 'blood_stool') = (threshold is null))
);

comment on table public.care_signals is 'S30d 진료 신호 규칙(Q51). 서버가 판정한다. 홈 카드와 편지 칸 7';

alter table public.care_signals enable row level security;
create policy care_signals_read on public.care_signals for select to authenticated using (true);
revoke all on public.care_signals from anon, authenticated;
grant select on public.care_signals to authenticated;

-- 3~6개월은 "6개월까지 포함"으로 넣었다 [가정]. 문장은 원문을 옮기지 않고 직접 쓴 말(12/14 승인 예시 3 문장에 맞춤)
insert into public.care_signals (code, level, kind, from_month, to_month, threshold, message, source_name, source_url, source_updated) values
  ('fever_under_3m', 'emergency', 'temperature', 0, 2, 38.0,
   '3개월 미만 아기가 38℃ 이상이에요. 바로 응급실 진료를 받아 보세요.',
   '질병관리청 「소아 발열 대처법」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951', '2026-09-29'),
  ('fever_41', 'emergency', 'temperature', 0, null, 41.0,
   '41℃ 이상이에요. 바로 응급실 진료를 받아 보세요.',
   '질병관리청 「소아 발열 대처법」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951', '2026-09-29'),
  ('fever_3to6m_39', 'visit', 'temperature', 3, 6, 39.0,
   '3~6개월 아기가 39℃ 이상이에요. 소아청소년과 진료를 받아 보세요.',
   '질병관리청 「소아 발열 대처법」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951', '2026-09-29'),
  ('fever_5_days', 'visit', 'fever_days', 0, null, 5,
   '기록상 열이 5일 넘게 이어지고 있어요. 진료를 받아 보세요.',
   '질병관리청 「소아 발열 대처법」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951', '2026-09-29'),
  ('wet_gap_6h', 'visit', 'wet_gap', 0, null, 6,
   '기록상 소변 기저귀가 6시간 넘게 없어요(잠잔 시간은 뺐어요). 기록을 빠뜨렸는지 먼저 확인하고, 정말 젖지 않았다면 진료를 받아 보세요.',
   '질병관리청 「소아 발열 대처법」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951', '2026-09-29'),
  ('blood_stool', 'visit', 'blood_stool', 0, null, null,
   '대변에 피나 점액이 보인다고 기록됐어요. 진료를 받아 보세요.',
   '질병관리청 「대변 이상」', 'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5722', null);

-- 2. 돌봄 사실 표
create table public.care_facts (
  id bigint generated always as identity primary key,
  situation text not null check (situation in ('fever', 'loose_stool')),
  fact text not null check (btrim(fact) <> ''),
  from_month int not null default 0 check (from_month >= 0),
  to_month int check (to_month is null or to_month >= from_month),
  source_name text not null,
  source_url text not null check (source_url like 'https://%'),
  checked_on date,
  checked_by text,
  created_at timestamptz not null default now(),
  check ((checked_on is null) = (checked_by is null))
);

comment on table public.care_facts is 'S30d 돌봄 사실(Q51). 편지 칸 2는 checked_on이 있는 줄만 AI에 넘긴다';

alter table public.care_facts enable row level security;
create policy care_facts_read on public.care_facts for select to authenticated using (true);
revoke all on public.care_facts from anon, authenticated;
grant select on public.care_facts to authenticated;

insert into public.care_facts (situation, fact, from_month, to_month, source_name, source_url) values
  ('fever', '열이 날 때는 얇은 면 옷을 한 겹 입힌다', 0, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '방 온도는 22~24℃ 정도로 둔다', 0, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '수분을 자주 먹인다', 6, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '생후 6개월 전에는 의료진이 말하지 않았다면 물을 따로 먹이지 않는다', 0, 5, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '두꺼운 이불로 땀을 내게 하지 않는다', 0, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '알코올로 몸을 닦지 않는다', 0, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('fever', '어린이집 등원은 열이 내린 뒤 24시간 넘게 컨디션이 괜찮을 때 한다', 0, null, '질병관리청 「소아 발열 대처법」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6951'),
  ('loose_stool', '설사를 해도 굶기지 않는다', 0, null, '질병관리청 「대변 이상」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5722'),
  ('loose_stool', '이온음료와 과일주스는 탈수를 다스리는 데 알맞지 않다', 0, null, '질병관리청 「대변 이상」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5722'),
  ('loose_stool', '모유와 개월에 맞는 식사를 이어 간다', 0, null, '질병관리청 「급성 바이러스 위장관염」',
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6756');

-- 3. 체온 저장 (S24의 체온 칸을 여기서 먼저 만든다, 12/14 사용자 결정. 잰 곳 없음)
--    입력 범위 34.0~43.0℃ [가정]. 건강 정보에 동의한 사람만(S20 records_insert_health도 막는다)
create function public.record_temperature(
  p_child_id uuid,
  p_celsius numeric,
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
  v_id uuid;
  v_at timestamptz;
begin
  if p_celsius is null or p_celsius < 34 or p_celsius > 43 or p_celsius <> round(p_celsius, 1) then
    raise exception 'bad_celsius' using errcode = '22023';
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

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, 'temperature', coalesce(p_started_at, now()),
          jsonb_build_object('celsius', p_celsius), v_memo, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_temperature(uuid, numeric, timestamptz, text) from public, anon;
grant execute on function public.record_temperature(uuid, numeric, timestamptz, text) to authenticated;

-- 4. 기저귀: blood(피 · 점액이 보여요)를 더한 새 함수로 바꾼다. 대변 · 둘 다일 때만
drop function public.record_diaper(uuid, text, text, text, timestamptz, text);

create function public.record_diaper(
  p_child_id uuid,
  p_type text,
  p_color text default null,
  p_texture text default null,
  p_started_at timestamptz default null,
  p_memo text default null,
  p_blood boolean default false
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
  if coalesce(p_blood, false) and p_type = 'pee' then
    raise exception 'bad_blood' using errcode = '22023';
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

  v_detail := jsonb_strip_nulls(jsonb_build_object(
    'type', p_type, 'color', p_color, 'texture', p_texture,
    'blood', case when coalesce(p_blood, false) then true end
  ));

  insert into public.records (household_id, child_id, kind, started_at, detail, memo, created_by)
  values (v_household, p_child_id, 'diaper', coalesce(p_started_at, now()), v_detail, v_memo, auth.uid())
  returning id, records.started_at into v_id, v_at;

  return query select v_id, v_at;
end;
$$;

revoke all on function public.record_diaper(uuid, text, text, text, timestamptz, text, boolean) from public, anon;
grant execute on function public.record_diaper(uuid, text, text, text, timestamptz, text, boolean) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S30d): 아래 주석을 풀어 새 마이그레이션 `…_revert_s30d`로 적용한다
-- 주의: 이미 남은 체온 기록 · 기저귀의 blood 표시는 그대로 남는다
-- ─────────────────────────────────────────────────────────────
-- drop function if exists public.record_temperature(uuid, numeric, timestamptz, text);
-- drop function if exists public.record_diaper(uuid, text, text, text, timestamptz, text, boolean);
-- -- 그다음 supabase/migrations/20261213080000_s20_diaper.sql의 record_diaper(6개 인자)를 그대로 다시 만들고
-- -- revoke/grant 두 줄도 다시 실행한다
-- drop table if exists public.care_facts;
-- drop table if exists public.care_signals;
