drop function if exists public.complete_user_profile(
  text,
  text,
  text,
  integer,
  text,
  text,
  integer,
  boolean
);

create or replace function public.complete_user_profile(
  p_first_name text,
  p_last_name text,
  p_child_first_name text,
  p_child_last_name text,
  p_child_birth_year integer,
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

  insert into public.profiles (
    id,
    first_name,
    last_name,
    email,
    role,
    team_id,
    age,
    birth_year,
    child_first_name,
    child_last_name,
    child_age,
    privacy_accepted_at
  )
  values (
    user_id,
    btrim(p_first_name),
    btrim(p_last_name),
    user_email,
    'parent',
    null,
    null,
    null,
    null,
    null,
    null,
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

  perform public.create_child_profile_for_parent(
    user_id,
    p_child_first_name,
    p_child_last_name,
    p_child_birth_year
  );
end;
$$;

revoke all
on function public.complete_user_profile(text, text, text, text, integer, boolean)
from public;
grant execute
on function public.complete_user_profile(text, text, text, text, integer, boolean)
to authenticated;

create table if not exists public.staff_signup_authorizations (
  token uuid primary key default pg_catalog.gen_random_uuid(),
  email text not null unique,
  role text not null check (role in ('coach', 'admin')),
  created_by uuid not null references public.profiles(id),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.staff_signup_authorizations enable row level security;

create or replace function public.prepare_staff_signup(
  p_email text,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_token uuid;
begin
  if not (select public.is_current_user_admin()) then
    raise exception 'Ta operacja wymaga uprawnień administratora';
  end if;

  if nullif(btrim(lower(p_email)), '') is null
    or p_role not in ('coach', 'admin')
  then
    raise exception 'Nieprawidłowe dane tworzenia konta';
  end if;

  insert into public.staff_signup_authorizations (
    email,
    role,
    created_by,
    expires_at
  )
  values (
    lower(btrim(p_email)),
    p_role,
    (select auth.uid()),
    now() + interval '15 minutes'
  )
  on conflict (email) do update
  set
    token = pg_catalog.gen_random_uuid(),
    role = excluded.role,
    created_by = excluded.created_by,
    expires_at = excluded.expires_at,
    created_at = now()
  returning token
  into signup_token;

  return signup_token;
end;
$$;

revoke all
on function public.prepare_staff_signup(text, text)
from public;
grant execute
on function public.prepare_staff_signup(text, text)
to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb;
  selected_first_name text;
  selected_last_name text;
  selected_child_birth_year integer;
  selected_role text;
  staff_signup_token uuid;
begin
  metadata := coalesce(new.raw_user_meta_data, '{}'::jsonb);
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

  selected_role := metadata ->> 'role';

  if selected_role is not null
    and selected_role in ('coach', 'admin')
  then
    if coalesce(metadata ->> 'staff_signup_token', '') !~
      '^[0-9a-fA-F-]{36}$'
    then
      raise exception 'Brak autoryzacji do utworzenia konta pracownika';
    end if;

    staff_signup_token :=
      (metadata ->> 'staff_signup_token')::uuid;

    if not exists (
      select 1
      from public.staff_signup_authorizations
      where staff_signup_authorizations.token = staff_signup_token
        and staff_signup_authorizations.email = lower(new.email)
        and staff_signup_authorizations.role = selected_role
        and staff_signup_authorizations.expires_at > now()
    ) then
      raise exception 'Autoryzacja do utworzenia konta wygasła';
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

    insert into public.profiles (
      id,
      first_name,
      last_name,
      email,
      role,
      avatar_url,
      privacy_accepted_at
    )
    values (
      new.id,
      selected_first_name,
      selected_last_name,
      new.email,
      selected_role,
      nullif(btrim(metadata ->> 'avatar_url'), ''),
      now()
    );

    update auth.users
    set email_confirmed_at = coalesce(
      email_confirmed_at,
      now()
    )
    where id = new.id;

    delete from public.staff_signup_authorizations
    where token = staff_signup_token;

    return new;
  end if;

  if selected_role is not null
    and selected_role is distinct from 'parent'
  then
    raise exception
      'Publiczna rejestracja jest dostępna wyłącznie dla rodzica';
  end if;

  if selected_role is distinct from 'parent' then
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
      case
        when coalesce(metadata ->> 'privacy_accepted', 'false')
          in ('true', 't', '1')
          then now()
        else null
      end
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

  if coalesce(metadata ->> 'child_birth_year', '') ~ '^[0-9]{4}$' then
    selected_child_birth_year :=
      (metadata ->> 'child_birth_year')::integer;
  elsif coalesce(metadata ->> 'child_age', '') ~ '^[0-9]+$' then
    selected_child_birth_year :=
      extract(year from now())::integer - (metadata ->> 'child_age')::integer;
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
    child_first_name,
    child_last_name,
    child_age,
    privacy_accepted_at
  )
  values (
    new.id,
    selected_first_name,
    selected_last_name,
    new.email,
    'parent',
    null,
    null,
    null,
    null,
    null,
    null,
    now()
  );

  perform public.create_child_profile_for_parent(
    new.id,
    metadata ->> 'child_first_name',
    metadata ->> 'child_last_name',
    selected_child_birth_year
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();
