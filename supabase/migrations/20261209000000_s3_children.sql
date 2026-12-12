-- S3. 아이 추가
-- 만드는 것: children(아이) 표, 저장 전 검사(미래 생년월일, 건강 정보 동의), 행 단위 보안(RLS)
-- 규칙: 같은 집 구성원 모두 보기·추가·고치기. 알레르기는 보호자가 알려 준 것을 그대로 남기고 판정하지 않는다.

create table public.children (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 20),
  birth_date date not null,
  -- yes = 있음, no = 없음, unknown = 모름
  allergy_status text not null default 'unknown'
    check (allergy_status in ('yes', 'no', 'unknown')),
  allergies text[] not null default '{}',
  allergy_other text check (char_length(allergy_other) <= 50),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  -- 지울 때는 이 칸만 채우고 화면에서 숨긴다 (지우기는 다른 슬라이스)
  deleted_at timestamptz,
  -- 알레르기가 "있음"이 아니면 목록과 기타는 비어 있어야 한다
  check (allergy_status = 'yes' or (cardinality(allergies) = 0 and allergy_other is null))
);

create index children_household_id_idx on public.children (household_id, created_at);

-- ─────────────────────────────────────────────────────────────
-- 저장 전 검사
--  1. 생년월일이 한국 시간 오늘보다 뒤면 막는다
--  2. 건강 정보에 동의하지 않은 사람은 알레르기 칸을 넣거나 바꿀 수 없다
-- ─────────────────────────────────────────────────────────────

create function public.children_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  allergy_touched boolean;
begin
  if new.birth_date > (now() at time zone 'Asia/Seoul')::date then
    raise exception 'birth_date_in_future' using errcode = '22008';
  end if;

  if tg_op = 'INSERT' then
    allergy_touched := new.allergy_status <> 'unknown'
      or cardinality(new.allergies) > 0
      or new.allergy_other is not null;
  else
    allergy_touched := new.allergy_status is distinct from old.allergy_status
      or new.allergies is distinct from old.allergies
      or new.allergy_other is distinct from old.allergy_other;
  end if;

  if allergy_touched and not exists (
    select 1 from public.members
    where user_id = auth.uid() and health_consent
  ) then
    raise exception 'health_consent_required' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger children_guard
  before insert or update on public.children
  for each row execute function public.children_guard();

-- ─────────────────────────────────────────────────────────────
-- 행 단위 보안(RLS): 같은 집 구성원만
-- ─────────────────────────────────────────────────────────────

alter table public.children enable row level security;

create policy children_select on public.children
  for select to authenticated
  using (public.is_member(household_id));

create policy children_insert on public.children
  for insert to authenticated
  with check (public.is_member(household_id) and created_by = auth.uid());

create policy children_update on public.children
  for update to authenticated
  using (public.is_member(household_id))
  with check (public.is_member(household_id));

-- 표 권한: 필요한 칸만. 집(household_id)·남긴 사람·만든 시각은 고칠 수 없다
revoke all on public.children from anon, authenticated;
grant select on public.children to authenticated;
grant insert (household_id, nickname, birth_date, allergy_status, allergies, allergy_other, created_by)
  on public.children to authenticated;
grant update (nickname, birth_date, allergy_status, allergies, allergy_other)
  on public.children to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S3, 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s3`로 적용한다.
-- 주의: 아이 정보가 모두 지워진다. S3 칼럼 추가(eats)·S36·S9 뒤 슬라이스를 먼저 되돌린다
-- ─────────────────────────────────────────────────────────────
-- drop table if exists public.children;
-- drop function if exists public.children_guard();
