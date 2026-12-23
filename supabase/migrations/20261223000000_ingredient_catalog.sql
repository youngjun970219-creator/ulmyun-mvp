-- S9d 준비. 재료 이름 목록 (docs/20 3장, decisions Q37, 12/23 사용자 결정 "재료 목록 만들기")
-- 만드는 것: ingredient_catalog(재료 이름 목록 205개), ingredients.ingredient_id 연결, 새 재료 자동 연결
-- 규칙
--  - 담는 것은 재료 이름뿐이다. 이름은 레시피 검수 DB(recipe_review_v19)에 나온 재료 이름에서 골랐다.
--    레시피 이름 · 글 · 출처는 옮기지 않는다. 검수 DB는 읽지도 고치지도 않는다
--  - 이름이 똑같은 것만 자동으로 잇는다 (Q37 확정). aliases(다른 이름)는 적어만 두고 아직 잇는 데 쓰지 않는다
--  - allergens는 lib/allergens.ts와 같은 값. 분류 · 알레르기 · is_basic은 AI가 정리한 것이라 사람이 확인해야 한다 [가정]
--  - allergens가 비어 있어도 needs_label_check가 켜져 있으면 "없음"이 아니라 "모름"이다 (제품마다 성분이 다름)
--  - 앱은 알레르기를 판정하지 않는다. 나중에 레시피를 거를 때만 쓴다

create table public.ingredient_catalog (
  id uuid primary key default gen_random_uuid(),
  -- 화면에 보일 이름
  name text not null unique check (name = btrim(name) and char_length(name) between 1 and 30),
  -- 같은 재료로 볼 다른 이름 (계란 → 달걀)
  aliases text[] not null default '{}' check (array_position(aliases, null) is null and not (name = any (aliases))),
  food_group text not null check (food_group in ('채소', '버섯·해조류', '과일', '고기', '생선·해산물', '달걀', '콩·두부', '곡물·면', '유제품', '견과·씨앗', '양념·기름')),
  allergens text[] not null default '{}' check (allergens <@ array[
    '달걀', '우유', '메밀', '땅콩', '대두', '밀', '고등어', '게', '새우', '돼지고기', '복숭아', '토마토',
    '아황산류', '호두', '닭고기', '쇠고기', '오징어', '조개류', '잣'
  ]),
  -- 물 · 기름 · 양념처럼 냉장고에 잘 안 적는 것 (부족한 재료를 셀 때 뺀다)
  is_basic boolean not null default false,
  -- 제품마다 성분이 달라 포장을 봐야 하는 것 (간장 · 어묵 · 빵 등)
  needs_label_check boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.ingredient_catalog is '재료 이름 목록(docs/20 3장). 레시피가 아니라 이름만. 로그인한 사람은 읽기만';
comment on column public.ingredient_catalog.needs_label_check is '참이면 allergens에 없는 것도 "모름"으로 다룬다';

alter table public.ingredient_catalog enable row level security;
create policy ingredient_catalog_read on public.ingredient_catalog for select to authenticated using (true);
revoke all on public.ingredient_catalog from anon, authenticated;
grant select on public.ingredient_catalog to authenticated;

insert into public.ingredient_catalog (name, aliases, food_group, allergens, is_basic, needs_label_check) values
  -- 채소
  ('양파', '{}', '채소', '{}', false, false),
  ('당근', '{}', '채소', '{}', false, false),
  ('애호박', '{}', '채소', '{}', false, false),
  ('대파', '{}', '채소', '{}', false, false),
  ('감자', '{}', '채소', '{}', false, false),
  ('고구마', '{}', '채소', '{}', false, false),
  ('무', '{무우}', '채소', '{}', false, false),
  ('브로콜리', '{브로컬리}', '채소', '{}', false, false),
  ('단호박', '{밤호박}', '채소', '{}', false, false),
  ('양배추', '{}', '채소', '{}', false, false),
  ('시금치', '{}', '채소', '{}', false, false),
  ('가지', '{}', '채소', '{}', false, false),
  ('파프리카', '{"빨간 파프리카","노란 파프리카","주황 파프리카",미니파프리카}', '채소', '{}', false, false),
  ('오이', '{}', '채소', '{}', false, false),
  ('토마토', '{}', '채소', '{토마토}', false, false),
  ('방울토마토', '{}', '채소', '{토마토}', false, false),
  ('부추', '{}', '채소', '{}', false, false),
  ('청경채', '{}', '채소', '{}', false, false),
  ('마늘', '{다진마늘,"다진 마늘",통마늘,간마늘}', '채소', '{}', false, false),
  ('쪽파', '{}', '채소', '{}', false, false),
  ('콩나물', '{}', '채소', '{대두}', false, false),
  ('숙주', '{숙주나물}', '채소', '{}', false, false),
  ('옥수수', '{옥수수알}', '채소', '{}', false, false),
  ('연근', '{}', '채소', '{}', false, false),
  ('우엉', '{}', '채소', '{}', false, false),
  ('비트', '{}', '채소', '{}', false, false),
  ('배추', '{배추잎,배춧잎}', '채소', '{}', false, false),
  ('알배추', '{알배기배추}', '채소', '{}', false, false),
  ('피망', '{}', '채소', '{}', false, false),
  ('생강', '{}', '채소', '{}', false, false),
  ('깻잎', '{}', '채소', '{}', false, false),
  ('미나리', '{}', '채소', '{}', false, false),
  ('콜리플라워', '{컬리플라워}', '채소', '{}', false, false),
  ('아스파라거스', '{}', '채소', '{}', false, false),
  ('주키니', '{}', '채소', '{}', false, false),
  ('근대', '{}', '채소', '{}', false, false),
  ('아욱', '{}', '채소', '{}', false, false),
  ('케일', '{}', '채소', '{}', false, false),
  ('셀러리', '{}', '채소', '{}', false, false),
  ('양상추', '{}', '채소', '{}', false, false),
  ('쑥갓', '{}', '채소', '{}', false, false),
  ('냉이', '{}', '채소', '{}', false, false),
  ('취나물', '{}', '채소', '{}', false, false),
  ('얼갈이배추', '{얼갈이}', '채소', '{}', false, false),
  ('순무', '{}', '채소', '{}', false, false),
  ('토란', '{}', '채소', '{}', false, false),
  ('마늘종', '{마늘쫑}', '채소', '{}', false, false),
  ('세발나물', '{}', '채소', '{}', false, false),
  ('비타민채소', '{"비타민 채소"}', '채소', '{}', false, false),
  ('채심', '{}', '채소', '{}', false, false),
  ('고마쓰나', '{}', '채소', '{}', false, false),
  ('줄기콩', '{}', '채소', '{}', false, false),
  -- 버섯·해조류
  ('표고버섯', '{생표고}', '버섯·해조류', '{}', false, false),
  ('팽이버섯', '{}', '버섯·해조류', '{}', false, false),
  ('새송이버섯', '{새송이,미니새송이버섯,"미니 새송이버섯"}', '버섯·해조류', '{}', false, false),
  ('양송이버섯', '{양송이,"양송이 버섯"}', '버섯·해조류', '{}', false, false),
  ('느타리버섯', '{}', '버섯·해조류', '{}', false, false),
  ('다시마', '{}', '버섯·해조류', '{}', false, false),
  ('미역', '{건미역,마른미역}', '버섯·해조류', '{}', false, false),
  ('매생이', '{}', '버섯·해조류', '{}', false, false),
  ('김', '{아기김}', '버섯·해조류', '{}', false, true),
  ('한천', '{}', '버섯·해조류', '{}', false, false),
  -- 과일
  ('사과', '{}', '과일', '{}', false, false),
  ('바나나', '{}', '과일', '{}', false, false),
  ('배', '{}', '과일', '{}', false, false),
  ('딸기', '{}', '과일', '{}', false, false),
  ('아보카도', '{}', '과일', '{}', false, false),
  ('레몬', '{}', '과일', '{}', false, false),
  ('키위', '{}', '과일', '{}', false, false),
  ('참외', '{}', '과일', '{}', false, false),
  ('파인애플', '{}', '과일', '{}', false, false),
  ('대추', '{건대추}', '과일', '{}', false, false),
  ('건포도', '{}', '과일', '{}', false, true),
  -- 고기
  ('소고기', '{쇠고기,소고기다짐육,"소고기 다짐육","다진 소고기",다진소고기,"소고기 안심","쇠고기 안심","소고기 우둔살","소고기 우둔"}', '고기', '{쇠고기}', false, false),
  ('차돌박이', '{}', '고기', '{쇠고기}', false, false),
  ('돼지고기', '{돼지고기다짐육,"돼지고기 다짐육","다진 돼지고기","돼지고기 안심",돼지안심,돼지등심}', '고기', '{돼지고기}', false, false),
  ('닭고기', '{닭안심,"닭 안심",닭안심살,닭가슴살,"닭 가슴살",닭다리살,"다진 닭고기"}', '고기', '{닭고기}', false, false),
  ('닭간', '{}', '고기', '{닭고기}', false, false),
  ('오리고기', '{}', '고기', '{}', false, false),
  ('베이컨', '{}', '고기', '{돼지고기}', false, true),
  ('햄', '{}', '고기', '{}', false, true),
  ('소시지', '{소세지}', '고기', '{}', false, true),
  -- 생선·해산물
  ('새우', '{새우살,냉동새우,"냉동 새우",생새우,칵테일새우}', '생선·해산물', '{새우}', false, false),
  ('밥새우', '{}', '생선·해산물', '{새우}', false, false),
  ('건새우', '{}', '생선·해산물', '{새우}', false, false),
  ('오징어', '{}', '생선·해산물', '{오징어}', false, false),
  ('전복', '{전복살}', '생선·해산물', '{조개류}', false, false),
  ('바지락', '{}', '생선·해산물', '{조개류}', false, false),
  ('가리비', '{}', '생선·해산물', '{조개류}', false, false),
  ('꼬막', '{}', '생선·해산물', '{조개류}', false, false),
  ('연어', '{생연어,연어살}', '생선·해산물', '{}', false, false),
  ('대구', '{대구살,"대구 살"}', '생선·해산물', '{}', false, false),
  ('가자미', '{}', '생선·해산물', '{}', false, false),
  ('갈치', '{}', '생선·해산물', '{}', false, false),
  ('삼치', '{}', '생선·해산물', '{}', false, false),
  ('도미', '{}', '생선·해산물', '{}', false, false),
  ('방어', '{}', '생선·해산물', '{}', false, false),
  ('고등어', '{}', '생선·해산물', '{고등어}', false, false),
  ('흰살생선', '{}', '생선·해산물', '{}', false, false),
  ('멸치', '{}', '생선·해산물', '{}', false, false),
  ('잔멸치', '{지리멸치}', '생선·해산물', '{}', false, false),
  ('북어', '{북어채}', '생선·해산물', '{}', false, false),
  ('낙지', '{}', '생선·해산물', '{}', false, false),
  ('참치캔', '{캔참치}', '생선·해산물', '{}', false, true),
  ('가다랑어포', '{가쓰오부시}', '생선·해산물', '{}', false, false),
  ('어묵', '{오뎅,사각어묵}', '생선·해산물', '{}', false, true),
  ('맛살', '{게맛살}', '생선·해산물', '{}', false, true),
  -- 달걀
  ('달걀', '{계란}', '달걀', '{달걀}', false, false),
  ('달걀노른자', '{계란노른자,노른자}', '달걀', '{달걀}', false, false),
  ('메추리알', '{}', '달걀', '{달걀}', false, false),
  -- 콩·두부
  ('두부', '{}', '콩·두부', '{대두}', false, false),
  ('연두부', '{}', '콩·두부', '{대두}', false, false),
  ('순두부', '{}', '콩·두부', '{대두}', false, false),
  ('검은콩', '{검정콩}', '콩·두부', '{대두}', false, false),
  ('콩가루', '{}', '콩·두부', '{대두}', false, false),
  ('두유', '{}', '콩·두부', '{대두}', false, true),
  ('낫토', '{}', '콩·두부', '{대두}', false, true),
  ('완두콩', '{완두}', '콩·두부', '{}', false, false),
  ('병아리콩', '{}', '콩·두부', '{}', false, false),
  ('렌틸콩', '{}', '콩·두부', '{}', false, false),
  ('풋콩', '{}', '콩·두부', '{대두}', false, false),
  -- 곡물·면
  ('쌀', '{"불린 쌀",불린쌀,생쌀,백미}', '곡물·면', '{}', false, false),
  ('밥', '{쌀밥,공기밥}', '곡물·면', '{}', false, false),
  ('진밥', '{"진 밥"}', '곡물·면', '{}', false, false),
  ('쌀가루', '{}', '곡물·면', '{}', false, false),
  ('찹쌀', '{"불린 찹쌀"}', '곡물·면', '{}', false, false),
  ('찹쌀가루', '{}', '곡물·면', '{}', false, false),
  ('오트밀', '{}', '곡물·면', '{}', false, true),
  ('귀리가루', '{}', '곡물·면', '{}', false, true),
  ('밀가루', '{}', '곡물·면', '{밀}', false, false),
  ('통밀가루', '{}', '곡물·면', '{밀}', false, false),
  ('박력분', '{}', '곡물·면', '{밀}', false, false),
  ('메밀가루', '{}', '곡물·면', '{메밀}', false, true),
  ('부침가루', '{}', '곡물·면', '{밀}', false, true),
  ('튀김가루', '{}', '곡물·면', '{밀}', false, true),
  ('빵가루', '{}', '곡물·면', '{밀}', false, true),
  ('식빵', '{}', '곡물·면', '{밀}', false, true),
  ('전분', '{전분가루}', '곡물·면', '{}', false, true),
  ('감자전분', '{}', '곡물·면', '{}', false, false),
  ('옥수수전분', '{}', '곡물·면', '{}', false, false),
  ('우동면', '{우동,우동사리}', '곡물·면', '{밀}', false, true),
  ('소면', '{건소면}', '곡물·면', '{밀}', false, true),
  ('파스타면', '{스파게티면,스파게티}', '곡물·면', '{밀}', false, true),
  ('쌀국수', '{쌀국수면}', '곡물·면', '{}', false, true),
  ('당면', '{}', '곡물·면', '{}', false, false),
  ('만두피', '{}', '곡물·면', '{밀}', false, true),
  ('떡', '{}', '곡물·면', '{}', false, true),
  ('누룽지', '{}', '곡물·면', '{}', false, false),
  -- 유제품
  ('우유', '{}', '유제품', '{우유}', false, false),
  ('분유', '{}', '유제품', '{우유}', false, true),
  ('치즈', '{아기치즈,"아기 치즈",슬라이스치즈}', '유제품', '{우유}', false, true),
  ('모짜렐라치즈', '{"모짜렐라 치즈",모차렐라치즈}', '유제품', '{우유}', false, true),
  ('코티지치즈', '{}', '유제품', '{우유}', false, true),
  ('버터', '{무염버터,"무염 버터"}', '유제품', '{우유}', false, false),
  ('생크림', '{}', '유제품', '{우유}', false, true),
  ('요거트', '{"플레인 요거트","플레인 요구르트","무가당 요거트"}', '유제품', '{우유}', false, true),
  -- 견과·씨앗
  ('땅콩', '{}', '견과·씨앗', '{땅콩}', false, false),
  ('호두', '{}', '견과·씨앗', '{호두}', false, false),
  ('잣', '{}', '견과·씨앗', '{잣}', false, false),
  ('아몬드', '{}', '견과·씨앗', '{}', false, false),
  ('아몬드가루', '{}', '견과·씨앗', '{}', false, false),
  ('밤', '{}', '견과·씨앗', '{}', false, false),
  ('참깨', '{통깨,깨}', '견과·씨앗', '{}', false, false),
  ('검은깨', '{}', '견과·씨앗', '{}', false, false),
  ('들깨가루', '{들깻가루}', '견과·씨앗', '{}', false, false),
  ('해바라기씨', '{}', '견과·씨앗', '{}', false, false),
  -- 양념·기름
  ('물', '{생수}', '양념·기름', '{}', true, false),
  ('식용유', '{}', '양념·기름', '{}', true, true),
  ('현미유', '{}', '양념·기름', '{}', true, false),
  ('올리브유', '{올리브오일}', '양념·기름', '{}', true, false),
  ('카놀라유', '{}', '양념·기름', '{}', true, false),
  ('포도씨유', '{}', '양념·기름', '{}', true, false),
  ('참기름', '{}', '양념·기름', '{}', true, false),
  ('들기름', '{}', '양념·기름', '{}', true, false),
  ('소금', '{굵은소금}', '양념·기름', '{}', true, false),
  ('설탕', '{}', '양념·기름', '{}', true, false),
  ('후추', '{후춧가루}', '양념·기름', '{}', true, false),
  ('간장', '{진간장,양조간장,국간장,아기간장,"아기 간장"}', '양념·기름', '{}', true, true),
  ('된장', '{}', '양념·기름', '{대두}', true, true),
  ('미소된장', '{미소}', '양념·기름', '{대두}', true, true),
  ('식초', '{}', '양념·기름', '{}', true, true),
  ('맛술', '{미림}', '양념·기름', '{}', true, true),
  ('청주', '{}', '양념·기름', '{}', true, true),
  ('굴소스', '{}', '양념·기름', '{조개류}', true, true),
  ('멸치액젓', '{}', '양념·기름', '{}', true, true),
  ('까나리액젓', '{}', '양념·기름', '{}', true, true),
  ('참치액젓', '{}', '양념·기름', '{}', true, true),
  ('케첩', '{케찹,토마토케첩,토마토케찹}', '양념·기름', '{토마토}', true, true),
  ('마요네즈', '{}', '양념·기름', '{달걀}', true, true),
  ('카레가루', '{"카레 가루"}', '양념·기름', '{}', true, true),
  ('고춧가루', '{}', '양념·기름', '{}', true, false),
  ('마늘가루', '{}', '양념·기름', '{}', true, false),
  ('생강가루', '{}', '양념·기름', '{}', true, false),
  ('올리고당', '{}', '양념·기름', '{}', true, false),
  ('물엿', '{}', '양념·기름', '{}', true, false),
  ('조청', '{쌀조청}', '양념·기름', '{}', true, true),
  ('꿀', '{}', '양념·기름', '{}', true, false),
  ('매실청', '{매실액}', '양념·기름', '{}', true, false),
  ('레몬즙', '{}', '양념·기름', '{}', true, true),
  ('육수', '{}', '양념·기름', '{}', true, true),
  ('멸치육수', '{"멸치 육수"}', '양념·기름', '{}', true, true),
  ('채수', '{"채소 육수",채소육수,야채육수}', '양념·기름', '{}', true, true),
  ('소고기 육수', '{소고기육수}', '양념·기름', '{쇠고기}', true, true),
  ('닭고기 육수', '{닭육수,"닭 육수"}', '양념·기름', '{닭고기}', true, true),
  ('베이킹파우더', '{}', '양념·기름', '{}', true, true);

-- 이름과 다른 이름이 두 재료에 겹치면 멈춘다
do $$
begin
  if exists (
    select 1 from (
      select name as n from public.ingredient_catalog
      union all
      select unnest(aliases) from public.ingredient_catalog
    ) t group by n having count(*) > 1
  ) then
    raise exception 'ingredient_catalog_name_overlap';
  end if;
end;
$$;

-- 냉장고 재료의 비워 둔 칸(S9)을 목록과 잇는다
alter table public.ingredients
  add constraint ingredients_ingredient_id_fkey
  foreign key (ingredient_id) references public.ingredient_catalog (id) on delete set null;
create index ingredients_ingredient_id_idx on public.ingredients (ingredient_id);

-- 새로 담는 재료: 이름이 똑같을 때만 잇는다. 없으면 비워 둔 채 글자 그대로 저장된다
create function public.link_ingredient_catalog()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  select c.id into new.ingredient_id from public.ingredient_catalog c where c.name = new.name;
  return new;
end;
$$;
revoke all on function public.link_ingredient_catalog() from public, anon, authenticated;

create trigger ingredients_link_catalog
  before insert on public.ingredients
  for each row execute function public.link_ingredient_catalog();

-- 이미 있는 재료 잇기. 목록을 늘리는 마이그레이션에서도 이 문장을 다시 쓴다
update public.ingredients i
   set ingredient_id = c.id
  from public.ingredient_catalog c
 where c.name = i.name and i.ingredient_id is null;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_ingredient_catalog`로 적용한다.
-- 냉장고 재료의 이름 · 수량은 그대로 남고 연결만 사라진다
-- ─────────────────────────────────────────────────────────────
-- drop trigger if exists ingredients_link_catalog on public.ingredients;
-- drop function if exists public.link_ingredient_catalog();
-- drop index if exists public.ingredients_ingredient_id_idx;
-- alter table public.ingredients drop constraint if exists ingredients_ingredient_id_fkey;
-- update public.ingredients set ingredient_id = null where ingredient_id is not null;
-- drop table if exists public.ingredient_catalog;
