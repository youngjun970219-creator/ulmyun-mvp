-- S30a 더함 (decisions.md Q51 잠, 12/14): 0~1개월 하루 총 수면 16~20시간
-- 출처: 질병관리청 「2021 영유아건강검진 검진의사 상담 매뉴얼」 p.141 (설명 문장)
-- 다른 줄과 같이 checked_on은 비워 둔다. 사용자가 원문 p.141과 대조한 뒤 채우면 편지가 평가에 쓴다
-- 2~11개월은 표에 넣지 않는다(국내 숫자 없음). 편지가 그 아이의 지난 7일 평균과 비교한다(서버 계산)

insert into public.month_norms (item, from_month, to_month, min, max, unit, source_name, source_year, source_url) values
  ('sleep_total', 0, 1, 16, 20, '시간', '질병관리청 「2021 영유아건강검진 검진의사 상담 매뉴얼」', 2021,
   'https://www.kdca.go.kr/bbs/kdca/55/259380/download.do');

-- ─────────────────────────────────────────────────────────────
-- 되돌리기: 아래 주석을 풀어 새 마이그레이션 `…_revert_s30a_newborn_sleep`로 적용한다
-- ─────────────────────────────────────────────────────────────
-- delete from public.month_norms where item = 'sleep_total' and from_month = 0 and to_month = 1;
