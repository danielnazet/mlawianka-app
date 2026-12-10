alter table public.profiles
  add column if not exists birth_year integer;

alter table public.profiles
  drop constraint if exists profiles_birth_year_check;

alter table public.profiles
  add constraint profiles_birth_year_check
  check (birth_year is null or birth_year between 1900 and 2100)
  not valid;

alter table public.profiles
  drop constraint if exists profiles_age_check;

alter table public.profiles
  add constraint profiles_age_check
  check (age is null or age between 3 and 100)
  not valid;

alter table public.profiles
  alter column role drop not null;

create or replace function public.find_team_id_for_birth_year(
  p_birth_year integer
)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  calculated_age integer;
  required_team_number integer;
  selected_team_id integer;
begin
  if p_birth_year is null then
    return null;
  end if;

  calculated_age :=
    extract(year from now())::integer - p_birth_year;

  if calculated_age not between 0 and 100 then
    return null;
  end if;

  required_team_number := case
    when calculated_age between 3 and 8 then 8
    when calculated_age between 9 and 10 then 10
    when calculated_age between 11 and 12 then 12
    when calculated_age between 13 and 15 then 14
    else null
  end;

  if required_team_number is null then
    return null;
  end if;

  select min(matched.id)
  into selected_team_id
  from (
    select teams.id
    from public.teams
    where teams.is_active = true
      and (
        pg_catalog.regexp_match(
          teams.name,
          '(^|[^[:alnum:]])u[ -]*([0-9]+)($|[^0-9])',
          'i'
        )
      )[2]::integer = required_team_number
  ) as matched;

  if (
    select count(*)
    from public.teams
    where teams.is_active = true
      and (
        pg_catalog.regexp_match(
          teams.name,
          '(^|[^[:alnum:]])u[ -]*([0-9]+)($|[^0-9])',
          'i'
        )
      )[2]::integer = required_team_number
  ) = 1 then
    return selected_team_id;
  end if;

  return null;
end;
$$;

revoke all on function public.find_team_id_for_birth_year(integer) from public;
grant execute on function public.find_team_id_for_birth_year(integer)
to anon, authenticated;

create or replace function public.create_child_profile_for_parent(
  p_parent_id uuid,
  p_first_name text,
  p_last_name text,
  p_birth_year integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  child_id uuid;
  calculated_age integer;
begin
  if nullif(btrim(p_first_name), '') is null
    or nullif(btrim(p_last_name), '') is null
  then
    raise exception 'Dane dziecka są wymagane';
  end if;

  if p_birth_year is null then
    raise exception 'Rok urodzenia dziecka jest wymagany';
  end if;

  calculated_age :=
    extract(year from now())::integer - p_birth_year;

  if calculated_age not between 3 and 18 then
    raise exception 'Nieprawidłowy rok urodzenia dziecka';
  end if;

  child_id := pg_catalog.gen_random_uuid();

  insert into public.profiles (
    id,
    first_name,
    last_name,
    role,
    team_id,
    age,
    birth_year
  )
  values (
    child_id,
    btrim(p_first_name),
    btrim(p_last_name),
    'player',
    public.find_team_id_for_birth_year(p_birth_year),
    calculated_age,
    p_birth_year
  );

  insert into public.parent_children (parent_id, child_id)
  values (p_parent_id, child_id);

  return child_id;
end;
$$;

revoke all
on function public.create_child_profile_for_parent(uuid, text, text, integer)
from public;

create or replace function public.add_child_profile(
  p_first_name text,
  p_last_name text,
  p_birth_year integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_id uuid;
begin
  parent_id := (select auth.uid());

  if parent_id is null
    or not exists (
      select 1
      from public.profiles
      where profiles.id = parent_id
        and profiles.role = 'parent'
    )
  then
    raise exception 'Tylko rodzic może dodać profil dziecka';
  end if;

  return public.create_child_profile_for_parent(
    parent_id,
    p_first_name,
    p_last_name,
    p_birth_year
  );
end;
$$;

revoke all on function public.add_child_profile(text, text, integer)
from public;
grant execute on function public.add_child_profile(text, text, integer)
to authenticated;

create or replace function public.complete_user_profile(
  p_first_name text,
  p_last_name text,
  p_role text,
  p_birth_year integer default null,
  p_child_first_name text default null,
  p_child_last_name text default null,
  p_child_birth_year integer default null,
  p_privacy_accepted boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_id uuid;
  user_email text;
  existing_role text;
  calculated_age integer;
begin
  user_id := (select auth.uid());

  if user_id is null then
    raise exception 'Wymagane jest zalogowanie';
  end if;

  if p_privacy_accepted is not true then
    raise exception 'Akceptacja polityki prywatności jest wymagana';
  end if;

  select profiles.role, coalesce(profiles.email, auth.email())
  into existing_role, user_email
  from public.profiles
  where profiles.id = user_id
  for update;

  if existing_role is not null then
    raise exception 'Profil użytkownika jest już uzupełniony';
  end if;

  if nullif(btrim(p_first_name), '') is null
    or nullif(btrim(p_last_name), '') is null
  then
    raise exception 'Imię i nazwisko są wymagane';
  end if;

  if p_role not in ('player', 'parent', 'fan') then
    raise exception 'Nieprawidłowa rola';
  end if;

  if p_role = 'player' then
    if p_birth_year is null then
      raise exception 'Rok urodzenia zawodnika jest wymagany';
    end if;

    calculated_age :=
      extract(year from now())::integer - p_birth_year;

    if calculated_age not between 4 and 100 then
      raise exception 'Nieprawidłowy rok urodzenia zawodnika';
    end if;
  end if;

  insert into public.profiles (
    id,
    first_name,
    last_name,
    email,
    role,
    team_id,
    age,
    birth_year,
    privacy_accepted_at
  )
  values (
    user_id,
    btrim(p_first_name),
    btrim(p_last_name),
    user_email,
    p_role,
    case
      when p_role = 'player'
        then public.find_team_id_for_birth_year(p_birth_year)
      else null
    end,
    case when p_role = 'player' then calculated_age else null end,
    case when p_role = 'player' then p_birth_year else null end,
    now()
  )
  on conflict (id) do update
  set
    first_name = excluded.first_name,
    last_name = excluded.last_name,
    email = excluded.email,
    role = excluded.role,
    team_id = excluded.team_id,
    age = excluded.age,
    birth_year = excluded.birth_year,
    child_first_name = null,
    child_last_name = null,
    child_age = null,
    privacy_accepted_at = excluded.privacy_accepted_at;

  if p_role = 'parent' then
    perform public.create_child_profile_for_parent(
      user_id,
      p_child_first_name,
      p_child_last_name,
      p_child_birth_year
    );
  end if;
end;
$$;

revoke all
on function public.complete_user_profile(text, text, text, integer, text, text, integer, boolean)
from public;
grant execute
on function public.complete_user_profile(text, text, text, integer, text, text, integer, boolean)
to authenticated;

create or replace function public.set_profile_team_as_admin(
  p_profile_id uuid,
  p_team_id integer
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

  if p_team_id is not null
    and not exists (
      select 1
      from public.teams
      where teams.id = p_team_id
    )
  then
    raise exception 'Nieprawidłowa grupa';
  end if;

  update public.profiles
  set team_id = p_team_id
  where profiles.id = p_profile_id;

  if not found then
    raise exception 'Nie znaleziono profilu';
  end if;
end;
$$;

revoke all
on function public.set_profile_team_as_admin(uuid, integer)
from public;
grant execute
on function public.set_profile_team_as_admin(uuid, integer)
to authenticated;

create or replace function public.set_profile_role_as_admin(
  p_profile_id uuid,
  p_role text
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

  if p_role not in ('coach', 'admin') then
    raise exception 'Nieprawidłowa rola';
  end if;

  update public.profiles
  set role = p_role
  where profiles.id = p_profile_id;

  if not found then
    raise exception 'Nie znaleziono profilu';
  end if;
end;
$$;

revoke all
on function public.set_profile_role_as_admin(uuid, text)
from public;
grant execute
on function public.set_profile_role_as_admin(uuid, text)
to authenticated;

revoke update on public.profiles from anon, authenticated;
grant update (first_name, last_name, avatar_url, push_token)
on public.profiles
to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb;
  selected_role text;
  selected_first_name text;
  selected_last_name text;
  selected_birth_year integer;
  selected_child_birth_year integer;
  calculated_age integer;
  is_oauth boolean;
begin
  metadata := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  is_oauth :=
    coalesce(new.raw_app_meta_data ->> 'provider', '') not in ('', 'email')
    or (
      metadata ? 'iss'
      and metadata ->> 'iss' like '%google%'
    );

  selected_first_name := coalesce(
    nullif(btrim(metadata ->> 'first_name'), ''),
    nullif(btrim(metadata ->> 'given_name'), ''),
    nullif(btrim(split_part(metadata ->> 'full_name', ' ', 1)), ''),
    nullif(btrim(split_part(metadata ->> 'name', ' ', 1)), '')
  );

  selected_last_name := coalesce(
    nullif(btrim(metadata ->> 'last_name'), ''),
    nullif(btrim(metadata ->> 'family_name'), ''),
    nullif(
      btrim(
        substr(
          metadata ->> 'full_name',
          length(split_part(metadata ->> 'full_name', ' ', 1)) + 2
        )
      ),
      ''
    ),
    nullif(
      btrim(
        substr(
          metadata ->> 'name',
          length(split_part(metadata ->> 'name', ' ', 1)) + 2
        )
      ),
      ''
    )
  );

  selected_role := case
    when metadata ->> 'role' in ('player', 'parent', 'fan')
      then metadata ->> 'role'
    when is_oauth then null
    else 'fan'
  end;

  if is_oauth and selected_role is null then
    insert into public.profiles (
      id,
      first_name,
      last_name,
      email,
      role,
      privacy_accepted_at
    )
    values (
      new.id,
      coalesce(selected_first_name, 'Użytkownik'),
      coalesce(selected_last_name, ''),
      new.email,
      null,
      null
    );

    return new;
  end if;

  if selected_first_name is null
    or selected_last_name is null
  then
    raise exception 'Imię i nazwisko są wymagane';
  end if;

  if coalesce(
    metadata ->> 'privacy_accepted',
    'false'
  ) not in ('true', 't', '1') then
    raise exception 'Akceptacja polityki prywatności jest wymagana';
  end if;

  if coalesce(metadata ->> 'birth_year', '') ~ '^[0-9]{4}$' then
    selected_birth_year := (metadata ->> 'birth_year')::integer;
  elsif coalesce(metadata ->> 'age', '') ~ '^[0-9]+$' then
    selected_birth_year :=
      extract(year from now())::integer - (metadata ->> 'age')::integer;
  end if;

  if coalesce(metadata ->> 'child_birth_year', '') ~ '^[0-9]{4}$' then
    selected_child_birth_year :=
      (metadata ->> 'child_birth_year')::integer;
  elsif coalesce(metadata ->> 'child_age', '') ~ '^[0-9]+$' then
    selected_child_birth_year :=
      extract(year from now())::integer - (metadata ->> 'child_age')::integer;
  end if;

  if selected_role = 'player' then
    calculated_age :=
      extract(year from now())::integer - selected_birth_year;

    if selected_birth_year is null
      or calculated_age not between 4 and 100
    then
      raise exception 'Nieprawidłowy rok urodzenia zawodnika';
    end if;
  end if;

  insert into public.profiles (
    id,
    first_name,
    last_name,
    email,
    role,
    team_id,
    age,
    birth_year,
    privacy_accepted_at
  )
  values (
    new.id,
    selected_first_name,
    selected_last_name,
    new.email,
    selected_role,
    case
      when selected_role = 'player'
        then public.find_team_id_for_birth_year(selected_birth_year)
      else null
    end,
    case when selected_role = 'player' then calculated_age else null end,
    case when selected_role = 'player' then selected_birth_year else null end,
    now()
  );

  if selected_role = 'parent' then
    perform public.create_child_profile_for_parent(
      new.id,
      metadata ->> 'child_first_name',
      metadata ->> 'child_last_name',
      selected_child_birth_year
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

revoke insert on public.profiles from anon, authenticated;
drop policy if exists profiles_insert_authenticated on public.profiles;

revoke insert, update, delete on public.parent_children
from anon, authenticated;
drop policy if exists parent_children_manage on public.parent_children;
