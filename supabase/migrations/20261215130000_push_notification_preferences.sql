alter table public.profiles
  add column if not exists push_notifications_enabled boolean not null default true;

comment on column public.profiles.push_notifications_enabled is
  'Czy profil może otrzymywać powiadomienia push.';

revoke update (push_token)
on public.profiles
from anon, authenticated;

create or replace function public.set_my_push_notifications_enabled(
  p_enabled boolean,
  p_token text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_token text;
begin
  if auth.uid() is null then
    raise exception 'Wymagane jest uwierzytelnienie';
  end if;
  if p_enabled is null then
    raise exception 'Preferencja powiadomień jest wymagana';
  end if;

  normalized_token := nullif(btrim(p_token), '');
  if p_enabled and normalized_token is not null
    and normalized_token !~ '^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$'
  then
    raise exception 'Nieprawidłowy token Expo';
  end if;

  update public.profiles
  set
    push_notifications_enabled = p_enabled,
    push_token = case when p_enabled then normalized_token else null end
  where id = auth.uid();

  if not found then
    raise exception 'Nie znaleziono profilu użytkownika';
  end if;

  return p_enabled;
end;
$$;

revoke all
on function public.set_my_push_notifications_enabled(boolean, text)
from public, anon;
grant execute
on function public.set_my_push_notifications_enabled(boolean, text)
to authenticated;

-- Odbiorcy i tokeny nie mogą być pobierani przez klientów. Zachowujemy dostęp
-- do pozostałych kolumn używanych przez interfejs i istniejące reguły RLS.
revoke select on table public.profiles from authenticated;
grant select (
  id,
  first_name,
  last_name,
  email,
  role,
  team_id,
  child_first_name,
  child_last_name,
  age,
  child_age,
  privacy_accepted_at,
  created_at,
  avatar_url,
  birth_year,
  push_notifications_enabled
)
on public.profiles
to authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'matches'
  ) then
    alter publication supabase_realtime add table public.matches;
  end if;
end;
$$;
