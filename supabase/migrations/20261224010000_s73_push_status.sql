-- S73 알림이 갔는지 보이기 (slices.md S73, Q10)
-- 만드는 것: household_push_status(p_kind) 읽기 함수 하나. 표와 데이터는 바꾸지 않는다
-- - 로그인한 사람과 같은 집 구성원(나 포함)의 이름과 알림 받는 기기 주소. 기기가 없으면 빈 배열
-- - p_kind를 주면 그 종류를 끈 사람은 뺀다(껐다는 사실을 저장 안내에 드러내지 않는다)
-- - 받는 기기의 열쇠(p256dh, auth)는 돌려주지 않는다. 보낼 때는 지금처럼 household_push_targets를 쓴다

create function public.household_push_status(p_kind text default null)
returns table (user_id uuid, display_name text, endpoints text[])
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, m.display_name,
    coalesce(array_agg(s.endpoint) filter (where s.endpoint is not null), '{}')
  from public.members m
  left join public.push_subscriptions s on s.user_id = m.user_id
  where m.household_id = (select household_id from public.members where user_id = auth.uid())
    and (p_kind is null or not exists (
      select 1 from public.push_prefs p
      where p.user_id = m.user_id and p.kind = p_kind and p.enabled = false
    ))
  group by m.user_id, m.display_name, m.joined_at
  order by m.joined_at;
$$;

revoke all on function public.household_push_status(text) from public, anon;
grant execute on function public.household_push_status(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (docs/12_slice-checklist.md 5장)
-- 쓰는 법: 코드를 먼저 git revert하고 배포한 뒤, 아래 주석을 풀어 새 마이그레이션 `…_revert_s73`으로 적용한다.
-- 데이터는 그대로다
-- ─────────────────────────────────────────────────────────────
-- drop function public.household_push_status(text);
