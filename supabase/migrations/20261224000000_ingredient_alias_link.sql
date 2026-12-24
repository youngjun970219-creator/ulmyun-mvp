-- S9d 준비. 목록에 적힌 다른 이름도 잇기 (docs/20 3-3, decisions Q37, 12/24 사용자 결정 "다른 이름도 잇기")
-- 바꾸는 것: link_ingredient_catalog()가 name 다음으로 aliases도 본다. 이미 있는 재료도 다시 잇는다
-- 규칙
--  - 이름이 똑같은 재료가 먼저다. 없을 때만 목록에 적힌 다른 이름과 똑같은지 본다
--  - 비슷한 이름을 추측해서 잇지 않는다. 목록에 없으면 비워 둔 채 글자 그대로 저장된다
--  - 사람이 적은 이름(ingredients.name)은 바꾸지 않는다. 그래서 "계란"과 "달걀"은 냉장고에서 여전히 두 줄이다
--  - 이름과 다른 이름이 두 재료에 겹치지 않는지는 20261223000000에서 검사했다. 목록을 늘릴 때 그 검사도 다시 쓴다

create or replace function public.link_ingredient_catalog()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  select c.id into new.ingredient_id
    from public.ingredient_catalog c
   where c.name = new.name or new.name = any (c.aliases)
   order by (c.name = new.name) desc
   limit 1;
  return new;
end;
$$;

-- 이미 있는 재료 다시 잇기. 목록을 늘리는 마이그레이션에서도 이 두 문장을 이 순서로 쓴다
update public.ingredients i
   set ingredient_id = c.id
  from public.ingredient_catalog c
 where c.name = i.name and i.ingredient_id is null;

update public.ingredients i
   set ingredient_id = c.id
  from public.ingredient_catalog c
 where i.name = any (c.aliases) and i.ingredient_id is null;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_ingredient_alias_link`로 적용한다.
-- 이름이 똑같은 연결은 남고, 다른 이름으로 이은 것만 풀린다. 재료 이름 · 수량은 그대로다
-- ─────────────────────────────────────────────────────────────
-- create or replace function public.link_ingredient_catalog()
-- returns trigger
-- language plpgsql
-- security invoker
-- set search_path = public
-- as $$
-- begin
--   select c.id into new.ingredient_id from public.ingredient_catalog c where c.name = new.name;
--   return new;
-- end;
-- $$;
-- update public.ingredients i
--    set ingredient_id = null
--   from public.ingredient_catalog c
--  where c.id = i.ingredient_id and c.name <> i.name;
