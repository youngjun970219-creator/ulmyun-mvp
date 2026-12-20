-- S9e 재료 기한 알림 (slices.md S9e, docs/19 F, Q7 · Q33)
-- 만드는 것: push_prefs 종류 'ingredient_expiry'(기본 꺼짐), ingredient_expiry_targets(p_day)
-- - 다른 종류는 줄이 없으면 켜짐이지만, 이 종류는 enabled=true 줄이 있어야 켜짐(사람이 켠 것만)
-- - 사람이 적은 기한(ingredients.expires_on)이 p_day인 재료 이름을 집마다 묶어, 켠 사람의 기기와 함께 돌려준다
-- - 서버(아침 크론, 비밀 키)만 부른다. 앱이 기한을 정하거나 판단하지 않는다

alter table public.push_prefs drop constraint push_prefs_kind_check;
alter table public.push_prefs add constraint push_prefs_kind_check check (kind in (
  'puree_meal', 'breast', 'formula', 'pump', 'diaper', 'sleep', 'activity',
  'medicine', 'temperature', 'growth', 'note', 'food_prepared',
  'ingredient_expiry'  -- 재료 기한 (S9e, 기본 꺼짐)
));

create function public.ingredient_expiry_targets(p_day date)
returns table (endpoint text, p256dh text, auth text, names text[])
language sql
stable
security definer
set search_path = public
as $$
  with due as (
    select i.household_id, array_agg(distinct i.name order by i.name) as names
    from public.ingredients i
    where i.expires_on = p_day and i.deleted_at is null
    group by i.household_id
  )
  select s.endpoint, s.p256dh, s.auth, d.names
  from due d
  join public.members m on m.household_id = d.household_id
  join public.push_prefs p on p.user_id = m.user_id and p.kind = 'ingredient_expiry' and p.enabled
  join public.push_subscriptions s on s.user_id = m.user_id;
$$;

revoke all on function public.ingredient_expiry_targets(date) from public, anon, authenticated;
grant execute on function public.ingredient_expiry_targets(date) to service_role;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 코드를 먼저 git revert 한 뒤, 아래 주석을 풀어 새 마이그레이션 `…_revert_s9e`로 적용한다.
-- 주의: "재료 기한"을 켠 설정 줄이 지워진다. 재료 · 기한 데이터는 그대로다
-- ─────────────────────────────────────────────────────────────
-- drop function public.ingredient_expiry_targets(date);
-- delete from public.push_prefs where kind = 'ingredient_expiry';
-- alter table public.push_prefs drop constraint push_prefs_kind_check;
-- alter table public.push_prefs add constraint push_prefs_kind_check check (kind in (
--   'puree_meal', 'breast', 'formula', 'pump', 'diaper', 'sleep', 'activity',
--   'medicine', 'temperature', 'growth', 'note', 'food_prepared'
-- ));
