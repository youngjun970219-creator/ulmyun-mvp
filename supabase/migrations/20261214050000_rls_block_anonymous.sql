-- RLS 보안 점검 (12/14) — RLS는 그대로 켜 두고 정책만 더한다
--
-- 점검 결과 (Supabase 보안 점검 + 표별 정책 대조)
-- - public 표 10개 모두 RLS 켜짐. 모든 정책이 is_member(집 구성원) 또는 본인(user_id = auth.uid())으로 거른다
-- - 기록·아이·이유식은 records_guard / children_guard / prepared_foods_guard 트리거가 "같은 집 아이·이유식인지", 알레르기는 "건강 정보 동의"(Q14)를 다시 확인한다
-- - 이 파일이 막는 빈 곳 2가지
--   1) PRD·Q2: 로그인은 이메일 숫자 코드로만 한다. 익명 로그인 사용자(is_anonymous)는 우리 서비스 사용자가 아니므로
--      모든 집 데이터 표에서 읽기·쓰기를 막는 RESTRICTIVE 정책을 더한다 (지금 익명 사용자 0명, 앞으로 켜져도 막힘)
--      month_norms(공개 기준표)는 원래 누구나 읽는 표라 뺀다. events는 정책·권한이 없어 이미 아무도 직접 못 읽는다
--   2) rls_auto_enable()은 Supabase가 새 표에 RLS를 자동으로 켜는 이벤트 트리거 함수다. 앱에서 부를 일이 없으므로
--      anon·authenticated의 실행 권한을 거둔다 (트리거로 실행되는 것에는 영향 없음)

do $$
declare
  t text;
begin
  foreach t in array array[
    'children', 'daily_feedback', 'households', 'ingredients',
    'members', 'prepared_foods', 'push_subscriptions', 'records'
  ] loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using ((select coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false)) = false)
         with check ((select coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false)) = false)',
      t || '_no_anonymous', t
    );
  end loop;
end $$;

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 되돌리기
-- do $$ declare t text; begin
--   foreach t in array array['children','daily_feedback','households','ingredients','members','prepared_foods','push_subscriptions','records'] loop
--     execute format('drop policy if exists %I on public.%I', t || '_no_anonymous', t);
--   end loop; end $$;
-- grant execute on function public.rls_auto_enable() to public, anon, authenticated;
