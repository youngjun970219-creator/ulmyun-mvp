-- S59 아이 정보: 성별 · 순서 바꾸기 · 지우기 (12/22)
--   ① children.sex: 성별(선택). 비어 있으면 고르지 않은 것
--   ② children.sort_order: 집 안의 아이 순서. 지금 아이들은 추가한 순서대로 1, 2, 3 …
--   ③ move_child(): 앞 · 뒤 아이와 자리를 바꾼다
--   ④ delete_child(): 숨김 표시(deleted_at)만 한다. 기록 · 사진 · 준비된 이유식은 그대로 둔다 (Q40)
--   권한: 같은 집 구성원 누구나(Q3). deleted_at · sort_order는 직접 고칠 권한을 주지 않고 함수로만 바꾼다

alter table public.children
  add column sex text check (sex in ('male', 'female')),
  add column sort_order integer not null default 0;

update public.children c
set sort_order = o.n
from (
  select id, row_number() over (partition by household_id order by created_at, id) as n
  from public.children
) o
where o.id = c.id;

grant update (sex) on public.children to authenticated;

-- 새 아이는 맨 뒤로
create function public.children_set_order()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  select coalesce(max(sort_order), 0) + 1 into new.sort_order
  from public.children
  where household_id = new.household_id;
  return new;
end;
$$;

create trigger children_set_order
before insert on public.children
for each row execute function public.children_set_order();

-- 앞 · 뒤로 한 자리. 맨 앞에서 앞으로 누르면 아무것도 바꾸지 않고 false
create function public.move_child(p_child_id uuid, p_direction text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid;
  v_ids uuid[];
  v_from integer;
  v_to integer;
begin
  if p_direction is null or p_direction not in ('up', 'down') then
    raise exception 'bad_direction' using errcode = '22023';
  end if;

  select household_id into v_household
  from public.children
  where id = p_child_id and deleted_at is null;
  if v_household is null or not public.is_member(v_household) then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  -- 두 사람이 함께 눌러도 순서가 엉키지 않게 이 집 아이 줄을 잠근다
  perform 1 from public.children where household_id = v_household order by id for update;

  select array_agg(id order by sort_order, created_at, id) into v_ids
  from public.children
  where household_id = v_household and deleted_at is null;

  v_from := array_position(v_ids, p_child_id);
  v_to := v_from + case p_direction when 'up' then -1 else 1 end;
  if v_from is null or v_to < 1 or v_to > cardinality(v_ids) then
    return false;
  end if;
  v_ids[v_from] := v_ids[v_to];
  v_ids[v_to] := p_child_id;

  update public.children c
  set sort_order = o.n
  from unnest(v_ids) with ordinality as o(id, n)
  where c.id = o.id and c.sort_order is distinct from o.n;
  return true;
end;
$$;

-- 숨김 표시만. 되살리기는 운영자가 deleted_at을 비운다 (Q14 · Q40)
create function public.delete_child(p_child_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid;
begin
  select household_id into v_household
  from public.children
  where id = p_child_id and deleted_at is null;
  if v_household is null or not public.is_member(v_household) then
    raise exception 'child_not_found' using errcode = '42501';
  end if;

  update public.children set deleted_at = now()
  where id = p_child_id and deleted_at is null;
  return found;
end;
$$;

revoke execute on function public.children_set_order() from public, anon, authenticated;
revoke execute on function public.move_child(uuid, text) from public, anon;
revoke execute on function public.delete_child(uuid) from public, anon;
grant execute on function public.move_child(uuid, text) to authenticated;
grant execute on function public.delete_child(uuid) to authenticated;

-- 되돌리기
-- drop function public.delete_child(uuid);
-- drop function public.move_child(uuid, text);
-- drop trigger children_set_order on public.children;
-- drop function public.children_set_order();
-- alter table public.children drop column sort_order, drop column sex;
-- (고른 성별과 바꾼 순서는 사라진다. 지운 아이는 숨은 채로 남는다)
