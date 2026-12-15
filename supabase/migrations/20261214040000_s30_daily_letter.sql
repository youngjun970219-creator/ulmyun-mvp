-- S30. AI 하루 편지 (decisions.md Q49 · Q14 · Q17, 12/14)
-- 만드는 것
--   1. households.letter_enabled: 집 단위 편지 동의(기본 꺼짐, 12/14 사용자 결정: 집 단위 한 칸). 누가 언제 바꿨는지 남긴다
--   2. set_letter_enabled(): 같은 집 구성원 누구나 켜고 끈다 + 이벤트 letter_consent_changed
--   3. daily_feedback: 집 · 아이 · 날짜마다 편지 하나. 같은 집 구성원만 읽는다. 앱에서 직접 쓰기는 막는다
--   4. claim_daily_letter() / finish_daily_letter(): 서버가 편지를 만들 때만 부른다
--      - 여러 명이 동시에 열어도 먼저 잡은 한 사람만 만든다(pending 줄)
--      - API 오류 · 시간 초과면 줄을 지워서 다음에 열 때 한 번 더 시도한다
--      [가정] service role 키를 두지 않아 로그인한 구성원 권한의 함수로 만든다. 그래서 finish는
--      "자기가 5분 안에 잡은 pending 줄"만 채울 수 있다

-- 1. 집 단위 편지 동의
alter table public.households
  add column letter_enabled boolean not null default false,
  add column letter_changed_by uuid references auth.users (id) on delete set null,
  add column letter_changed_at timestamptz;

create function public.set_letter_enabled(p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_household uuid;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select household_id into caller_household from public.members where user_id = caller;
  if caller_household is null then
    raise exception 'no_household' using errcode = 'P0002';
  end if;

  update public.households
  set letter_enabled = coalesce(p_on, false),
      letter_changed_by = caller,
      letter_changed_at = now()
  where id = caller_household;

  perform public.log_event('letter_consent_changed', jsonb_build_object('on', coalesce(p_on, false)));
end;
$$;

revoke all on function public.set_letter_enabled(boolean) from public, anon;
grant execute on function public.set_letter_enabled(boolean) to authenticated;

-- 2. 편지 보관
create table public.daily_feedback (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  date date not null,
  status text not null default 'pending' check (status in ('pending', 'done')),
  text text,
  source text check (source in ('ai', 'template')),
  model text,
  norms_source text,
  rejected_reason text,
  claimed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, child_id, date),
  check (status = 'pending' or source is not null),
  check (source is distinct from 'ai' or (text is not null and char_length(text) between 1 and 600))
);

comment on table public.daily_feedback is 'S30 AI 하루 편지. 집·아이·날짜마다 하나. source=template이면 편지 없이 S29 요약만 보인다';

alter table public.daily_feedback enable row level security;

create policy daily_feedback_select on public.daily_feedback
  for select to authenticated using (public.is_member(household_id));

revoke all on public.daily_feedback from anon, authenticated;
grant select on public.daily_feedback to authenticated;

-- 3. 편지 만들기 잡기: 잡았으면 true. 이미 끝났거나 다른 사람이 쓰는 중이면 false
--    조건: 같은 집 아이 · 지난 날짜(한국 오늘보다 앞) · 편지 동의를 켠 집
create function public.claim_daily_letter(p_child_id uuid, p_date date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  target_household uuid;
  inserted_id bigint;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select c.household_id into target_household
  from public.children c
  join public.members m on m.household_id = c.household_id and m.user_id = caller
  join public.households h on h.id = c.household_id
  where c.id = p_child_id and c.deleted_at is null and h.letter_enabled;

  if target_household is null then
    return false;
  end if;
  if p_date >= (now() at time zone 'Asia/Seoul')::date then
    return false;
  end if;

  -- 5분 넘게 끝나지 않은 pending은 버려진 것으로 보고 다시 잡는다
  delete from public.daily_feedback
  where household_id = target_household and child_id = p_child_id and date = p_date
    and status = 'pending' and updated_at < now() - interval '5 minutes';

  insert into public.daily_feedback (household_id, child_id, date, status, claimed_by)
  values (target_household, p_child_id, p_date, 'pending', caller)
  on conflict (household_id, child_id, date) do nothing
  returning id into inserted_id;

  return inserted_id is not null;
end;
$$;

revoke all on function public.claim_daily_letter(uuid, date) from public, anon;
grant execute on function public.claim_daily_letter(uuid, date) to authenticated;

-- 4. 편지 마치기
--    p_source가 null이면(오류 · 시간 초과) 잡은 줄을 지워서 다음에 다시 시도한다
--    ai: 검사를 통과한 편지 / template: 기록이 적거나 검사에 걸림(text 없음, S29 요약만)
create function public.finish_daily_letter(
  p_child_id uuid,
  p_date date,
  p_source text,
  p_text text,
  p_model text,
  p_norms_source text,
  p_rejected_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  row_id bigint;
begin
  if caller is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;

  select f.id into row_id
  from public.daily_feedback f
  where f.child_id = p_child_id and f.date = p_date and f.status = 'pending'
    and f.claimed_by = caller and f.updated_at > now() - interval '5 minutes'
    and public.is_member(f.household_id);

  if row_id is null then
    return;
  end if;

  if p_source is null then
    delete from public.daily_feedback where id = row_id;
    return;
  end if;
  if p_source not in ('ai', 'template') then
    raise exception 'bad_source' using errcode = '22023';
  end if;

  update public.daily_feedback
  set status = 'done',
      source = p_source,
      text = case when p_source = 'ai' then btrim(p_text) else null end,
      model = p_model,
      norms_source = p_norms_source,
      rejected_reason = p_rejected_reason,
      updated_at = now()
  where id = row_id;

  perform public.log_event('feedback_letter_created', jsonb_build_object(
    'child_id', p_child_id, 'date', p_date, 'source', p_source, 'reason', p_rejected_reason));
  if p_source = 'template' and p_rejected_reason like 'rejected:%' then
    perform public.log_event('feedback_ai_rejected', jsonb_build_object(
      'child_id', p_child_id, 'date', p_date, 'reason', p_rejected_reason));
  end if;
end;
$$;

revoke all on function public.finish_daily_letter(uuid, date, text, text, text, text, text) from public, anon;
grant execute on function public.finish_daily_letter(uuid, date, text, text, text, text, text) to authenticated;

-- 되돌리기
-- drop function public.finish_daily_letter(uuid, date, text, text, text, text, text);
-- drop function public.claim_daily_letter(uuid, date);
-- drop table public.daily_feedback;
-- drop function public.set_letter_enabled(boolean);
-- alter table public.households drop column letter_changed_at, drop column letter_changed_by, drop column letter_enabled;
