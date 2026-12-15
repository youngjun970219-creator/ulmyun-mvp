-- S30a. 개월 기준 표 (decisions.md Q49 · Q50, 12/14)
-- AI 하루 편지(S30)가 "범위 안/밖"을 계산할 때만 읽는다. 국내(한국) 공식 자료만 넣는다(Q50)
-- 줄마다 출처 이름 · 기준 연도 · 주소가 있어야 한다. checked_on · checked_by는 사용자가 원문과 숫자를
-- 대조한 뒤에 채운다. S30은 checked_on이 있는 줄만 쓴다(확인 전에는 평가하지 않음)
-- 쓰기는 마이그레이션 · SQL 편집기(관리자)로만. 앱 사용자는 읽기만 한다

create table public.month_norms (
  id bigint generated always as identity primary key,
  item text not null check (item in ('puree_times', 'sleep_total', 'wet_diaper', 'breastfeed_times')),
  from_month int not null check (from_month >= 0),
  to_month int check (to_month is null or to_month >= from_month), -- null = 그 개월부터 계속
  min numeric not null check (min >= 0),
  max numeric not null check (max >= min),
  unit text not null,
  source_name text not null check (btrim(source_name) <> ''),
  source_year int not null check (source_year between 2000 and 2100),
  source_url text not null check (source_url like 'https://%'),
  checked_on date,
  checked_by text,
  created_at timestamptz not null default now(),
  check ((checked_on is null) = (checked_by is null))
);

comment on table public.month_norms is 'S30a 개월 기준 (국내 공식 자료만, Q50). S30 편지는 checked_on이 있는 줄만 쓴다';

alter table public.month_norms enable row level security;

create policy month_norms_read on public.month_norms
  for select to anon, authenticated using (true);

revoke all on public.month_norms from anon, authenticated;
grant select on public.month_norms to anon, authenticated;

-- 넣는 숫자 (docs/slices.md S30a, decisions.md Q49). 개월 구간은 겹치지 않게(좁은 구간 먼저)
insert into public.month_norms (item, from_month, to_month, min, max, unit, source_name, source_year, source_url) values
  -- 이유식 하루 횟수. 시작기(약 6개월) 1회는 평가에 쓰지 않아 넣지 않는다
  ('puree_times', 7, 8, 1, 2, '회', '질병관리청 국가건강정보포털 「식이영양(영유아)」', 2026,
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212'),
  ('puree_times', 9, 11, 2, 3, '회', '질병관리청 국가건강정보포털 「식이영양(영유아)」', 2026,
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212'),
  -- 12개월 이후 "3끼 + 간식 1~2회": 끼니(이유식 · 밥)만 3으로 보고 간식은 평가하지 않는다 [제안]
  ('puree_times', 12, null, 3, 3, '끼', '질병관리청 국가건강정보포털 「식이영양(영유아)」', 2026,
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=5212'),
  -- 하루 총 수면 (시간). 12~15개월이 1~2세보다 좁은 구간이라 먼저, 1~2세는 16개월부터
  ('sleep_total', 12, 15, 12, 15, '시간', '질병관리청 「2021 영유아건강검진 검진의사 상담 매뉴얼」', 2021,
   'https://www.kdca.go.kr/bbs/kdca/55/259380/download.do'),
  ('sleep_total', 16, 24, 11, 14, '시간', '질병관리청 「2021 영유아건강검진 검진의사 상담 매뉴얼」', 2021,
   'https://www.kdca.go.kr/bbs/kdca/55/259380/download.do'),
  -- 소변 기저귀 (2개월 전)
  ('wet_diaper', 0, 1, 6, 8, '개', '질병관리청 국가건강정보포털 「정상소아의 성장」', 2026,
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6485'),
  -- 모유 수유 횟수 (2개월 전)
  ('breastfeed_times', 0, 1, 8, 12, '회', '질병관리청 국가건강정보포털 「성공적인 모유 수유」', 2024,
   'https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6586');

-- 되돌리기
-- drop table public.month_norms;
