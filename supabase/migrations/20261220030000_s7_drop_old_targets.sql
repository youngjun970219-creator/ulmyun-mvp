-- S7 뒤정리: 종류를 받지 않는 S6 받는 사람 고르기 함수를 지운다
-- 새 코드(모든 알림이 household_push_targets(p_kind)를 부름)를 배포한 뒤에 적용한다

drop function public.household_push_targets();

-- 되돌리기: 20261220020000_s7_push_prefs.sql 끝 주석의 "인자 없는 함수를 먼저 다시 만든 뒤" 부분
