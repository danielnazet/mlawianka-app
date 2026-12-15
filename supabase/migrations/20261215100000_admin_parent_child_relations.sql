create or replace function public.add_parent_child_relation_as_admin(
  p_parent_id uuid,
  p_child_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_current_user_admin()) then
    raise exception 'Ta operacja wymaga uprawnień administratora';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = p_parent_id
      and profiles.role = 'parent'
  ) then
    raise exception 'Nie znaleziono profilu rodzica';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = p_child_id
      and profiles.role = 'player'
  ) then
    raise exception 'Nie znaleziono profilu zawodnika';
  end if;

  insert into public.parent_children (parent_id, child_id)
  values (p_parent_id, p_child_id)
  on conflict (parent_id, child_id) do nothing;
end;
$$;

revoke all
on function public.add_parent_child_relation_as_admin(uuid, uuid)
from public;
grant execute
on function public.add_parent_child_relation_as_admin(uuid, uuid)
to authenticated;

create or replace function public.remove_parent_child_relation_as_admin(
  p_parent_id uuid,
  p_child_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_current_user_admin()) then
    raise exception 'Ta operacja wymaga uprawnień administratora';
  end if;

  if not exists (
    select 1
    from public.profiles
    where profiles.id = p_parent_id
      and profiles.role = 'parent'
  ) or not exists (
    select 1
    from public.profiles
    where profiles.id = p_child_id
      and profiles.role = 'player'
  ) then
    raise exception 'Nieprawidłowa relacja rodzic-zawodnik';
  end if;

  delete from public.parent_children
  where parent_children.parent_id = p_parent_id
    and parent_children.child_id = p_child_id;
end;
$$;

revoke all
on function public.remove_parent_child_relation_as_admin(uuid, uuid)
from public;
grant execute
on function public.remove_parent_child_relation_as_admin(uuid, uuid)
to authenticated;
