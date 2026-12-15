alter table public.chat_members
  add column if not exists last_read_at timestamptz;

update public.chat_members
set last_read_at = now()
where last_read_at is null;

alter table public.chat_members
  alter column last_read_at set default now(),
  alter column last_read_at set not null;

create index if not exists chat_messages_conversation_created_id_desc_idx
  on public.chat_messages(conversation_id, created_at desc, id desc);

create index if not exists chat_members_user_conversation_idx
  on public.chat_members(user_id, conversation_id);

update public.chat_conversations
set title = 'Czat sztabu'
where kind = 'staff';

create or replace function public.can_chat_with(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select id, role::text as role, team_id
    from public.profiles
    where id = auth.uid()
  ),
  other_user as (
    select id, role::text as role, team_id
    from public.profiles
    where id = p_other_user_id
  )
  select coalesce((
    select case
      when me.id is null or other_user.id is null or me.id = other_user.id then false

      -- Profile dzieci istnieją wyłącznie jako dane członkowskie, nie kontakty.
      when exists (
        select 1
        from public.parent_children pc
        where pc.child_id = me.id
           or pc.child_id = other_user.id
      ) then false

      when not exists (
        select 1
        from auth.users u
        where u.id = other_user.id
      ) then false

      -- Administrator kontaktuje wszystkie dozwolone profile kont.
      when me.role = 'admin'
        and other_user.role in ('admin', 'parent', 'player', 'coach', 'fan') then true

      -- Wszystkie dozwolone konta mogą kontaktować administratora.
      when other_user.role = 'admin'
        and me.role in ('parent', 'player', 'coach', 'fan') then true

      -- Legacy fan pozostaje ograniczony do administratora.
      when me.role = 'fan' or other_user.role = 'fan' then false

      -- Trener kontaktuje rodziców dzieci i zawodników swoich drużyn.
      when me.role = 'coach' and other_user.role in ('parent', 'player') then exists (
        select 1
        from public.teams t
        where t.coach_id = me.id
          and (
            (
              other_user.role = 'player'
              and t.id = other_user.team_id
            )
            or (
              other_user.role = 'parent'
              and exists (
                select 1
                from public.parent_children pc
                join public.profiles child on child.id = pc.child_id
                where pc.parent_id = other_user.id
                  and child.team_id = t.id
              )
            )
          )
      )

      -- Rodzic lub zawodnik kontaktuje trenera własnej drużyny lub drużyny dziecka.
      when me.role in ('parent', 'player') and other_user.role = 'coach' then exists (
        select 1
        from public.teams t
        where t.coach_id = other_user.id
          and (
            (
              me.role = 'player'
              and t.id = me.team_id
            )
            or (
              me.role = 'parent'
              and exists (
                select 1
                from public.parent_children pc
                join public.profiles child on child.id = pc.child_id
                where pc.parent_id = me.id
                  and child.team_id = t.id
              )
            )
          )
      )

      else false
    end
    from me cross join other_user
  ), false);
$$;

create or replace function public.can_access_chat(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chat_conversations c
    where c.id = p_conversation_id
      and (
        (
          c.kind = 'staff'
          and exists (
            select 1
            from public.profiles p
            where p.id = auth.uid()
              and p.role::text in ('admin', 'coach')
              and not exists (
                select 1
                from public.parent_children pc
                where pc.child_id = p.id
              )
          )
        )
        or
        (
          c.kind = 'direct'
          and (select count(*) from public.chat_members m where m.conversation_id = c.id) = 2
          and exists (
            select 1
            from public.chat_members me_member
            where me_member.conversation_id = c.id
              and me_member.user_id = auth.uid()
          )
          and exists (
            select 1
            from public.chat_members other_member
            where other_member.conversation_id = c.id
              and other_member.user_id <> auth.uid()
              and public.can_chat_with(other_member.user_id)
          )
        )
      )
  );
$$;

create or replace function public.list_chat_contacts()
returns table (
  id uuid,
  first_name text,
  last_name text,
  role text,
  team_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.first_name,
    p.last_name,
    p.role::text,
    case
      when p.role::text = 'coach' then (
        select string_agg(t.name::text, ', ' order by t.name)
        from public.teams t
        where t.coach_id = p.id
      )
      when p.role::text = 'parent' then (
        select string_agg(t.name::text, ', ' order by t.name)
        from (
          select distinct team.name
          from public.parent_children relation
          join public.profiles child on child.id = relation.child_id
          join public.teams team on team.id = child.team_id
          where relation.parent_id = p.id
          union
          select team.name
          from public.teams team
          where team.id = p.team_id
        ) t
      )
      else (
        select t.name::text
        from public.teams t
        where t.id = p.team_id
      )
    end as team_name,
    p.avatar_url
  from public.profiles p
  where public.can_chat_with(p.id)
  order by p.last_name nulls last, p.first_name nulls last;
$$;

create or replace function public.get_or_create_direct_chat(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_key text;
  v_conversation_id uuid;
begin
  if v_me is null then
    raise exception 'Musisz być zalogowany' using errcode = '42501';
  end if;

  if not public.can_chat_with(p_other_user_id) then
    raise exception 'Brak uprawnień do tej rozmowy' using errcode = '42501';
  end if;

  v_key := 'direct:' || least(v_me::text, p_other_user_id::text)
    || ':' || greatest(v_me::text, p_other_user_id::text);

  perform pg_advisory_xact_lock(hashtextextended(v_key, 0));

  insert into public.chat_conversations (kind, conversation_key, title, created_by)
  values ('direct', v_key, 'Rozmowa prywatna', v_me)
  on conflict (conversation_key) do update
  set conversation_key = excluded.conversation_key
  returning id into v_conversation_id;

  insert into public.chat_members (conversation_id, user_id)
  values
    (v_conversation_id, v_me),
    (v_conversation_id, p_other_user_id)
  on conflict (conversation_id, user_id) do nothing;

  if exists (
    select 1
    from public.chat_members member
    where member.conversation_id = v_conversation_id
      and member.user_id not in (v_me, p_other_user_id)
  ) or (
    select count(*)
    from public.chat_members member
    where member.conversation_id = v_conversation_id
  ) <> 2 then
    raise exception 'Rozmowa ma nieprawidłowy skład członków' using errcode = '42501';
  end if;

  return v_conversation_id;
end;
$$;

create or replace function public.get_staff_conversation()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conversation_id uuid;
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role::text in ('admin', 'coach')
      and not exists (
        select 1
        from public.parent_children pc
        where pc.child_id = p.id
      )
  ) then
    raise exception 'Brak dostępu do czatu sztabu' using errcode = '42501';
  end if;

  select c.id
  into v_conversation_id
  from public.chat_conversations c
  where c.kind = 'staff'
  order by c.created_at
  limit 1;

  return v_conversation_id;
end;
$$;

insert into public.chat_members (conversation_id, user_id, last_read_at)
select c.id, p.id, now()
from public.chat_conversations c
cross join public.profiles p
where c.kind = 'staff'
  and p.role::text in ('admin', 'coach')
  and not exists (
    select 1
    from public.parent_children pc
    where pc.child_id = p.id
  )
on conflict (conversation_id, user_id) do nothing;

create or replace function public.mark_chat_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null or p_conversation_id is null
    or not public.can_access_chat(p_conversation_id) then
    raise exception 'Brak dostępu do tej rozmowy' using errcode = '42501';
  end if;

  insert into public.chat_members (conversation_id, user_id, last_read_at)
  values (p_conversation_id, v_me, now())
  on conflict (conversation_id, user_id)
  do update set last_read_at = greatest(
    public.chat_members.last_read_at,
    excluded.last_read_at
  );
end;
$$;

create or replace function public.list_chat_inbox()
returns table (
  contact_id uuid,
  conversation_id uuid,
  kind text,
  first_name text,
  last_name text,
  role text,
  team_name text,
  avatar_url text,
  last_message text,
  last_message_at timestamptz,
  unread_count bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_staff_id uuid;
begin
  if v_me is null then
    raise exception 'Musisz być zalogowany' using errcode = '42501';
  end if;

  select c.id
  into v_staff_id
  from public.chat_conversations c
  where c.kind = 'staff'
  order by c.created_at
  limit 1;

  -- Czas bazowy nowego członka sztabu to chwila pierwszego pobrania inboxa.
  if v_staff_id is not null and public.can_access_chat(v_staff_id) then
    insert into public.chat_members (conversation_id, user_id, last_read_at)
    values (v_staff_id, v_me, now())
    on conflict (conversation_id, user_id) do nothing;
  end if;

  return query
  with allowed_contacts as (
    select
      p.id,
      p.first_name,
      p.last_name,
      p.role::text as role,
      p.avatar_url,
      case
        when p.role::text = 'coach' then (
          select string_agg(t.name::text, ', ' order by t.name)
          from public.teams t
          where t.coach_id = p.id
        )
        when p.role::text = 'parent' then (
          select string_agg(parent_team.name::text, ', ' order by parent_team.name)
          from (
            select distinct team.name
            from public.parent_children relation
            join public.profiles child on child.id = relation.child_id
            join public.teams team on team.id = child.team_id
            where relation.parent_id = p.id
            union
            select team.name
            from public.teams team
            where team.id = p.team_id
          ) parent_team
        )
        else (
          select t.name::text
          from public.teams t
          where t.id = p.team_id
        )
      end as team_name
    from public.profiles p
    where public.can_chat_with(p.id)
  ),
  direct_rows as (
    select
      contact.id as contact_id,
      conversation.id as conversation_id,
      'direct'::text as kind,
      contact.first_name,
      contact.last_name,
      contact.role,
      contact.team_name,
      contact.avatar_url,
      latest.content as last_message,
      latest.created_at as last_message_at,
      coalesce((
        select count(*)
        from public.chat_messages message
        where message.conversation_id = conversation.id
          and message.sender_id <> v_me
          and message.created_at > own_member.last_read_at
      ), 0)::bigint as unread_count
    from allowed_contacts contact
    left join public.chat_conversations conversation
      on conversation.conversation_key =
        'direct:' || least(v_me::text, contact.id::text)
        || ':' || greatest(v_me::text, contact.id::text)
      and conversation.kind = 'direct'
      and public.can_access_chat(conversation.id)
    left join public.chat_members own_member
      on own_member.conversation_id = conversation.id
      and own_member.user_id = v_me
    left join lateral (
      select message.content, message.created_at
      from public.chat_messages message
      where message.conversation_id = conversation.id
      order by message.created_at desc, message.id desc
      limit 1
    ) latest on true
  ),
  staff_rows as (
    select
      null::uuid as contact_id,
      c.id as conversation_id,
      'staff'::text as kind,
      'Czat sztabu'::text as first_name,
      null::text as last_name,
      'staff'::text as role,
      'Administratorzy i trenerzy'::text as team_name,
      null::text as avatar_url,
      latest.content as last_message,
      latest.created_at as last_message_at,
      coalesce((
        select count(*)
        from public.chat_messages message
        where message.conversation_id = c.id
          and message.sender_id <> v_me
          and message.created_at > own_member.last_read_at
      ), 0)::bigint as unread_count
    from public.chat_conversations c
    join public.chat_members own_member
      on own_member.conversation_id = c.id
      and own_member.user_id = v_me
    left join lateral (
      select message.content, message.created_at
      from public.chat_messages message
      where message.conversation_id = c.id
      order by message.created_at desc, message.id desc
      limit 1
    ) latest on true
    where c.kind = 'staff'
      and c.id = v_staff_id
      and public.can_access_chat(c.id)
  )
  select rows.*
  from (
    select * from direct_rows
    union all
    select * from staff_rows
  ) rows
  order by
    (rows.last_message_at is not null) desc,
    rows.last_message_at desc nulls last,
    rows.last_name nulls last,
    rows.first_name nulls last;
end;
$$;

create or replace function public.mark_chat_sender_read()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.chat_members
  set last_read_at = greatest(last_read_at, new.created_at)
  where conversation_id = new.conversation_id
    and user_id = new.sender_id;

  return new;
end;
$$;

drop trigger if exists mark_chat_sender_read_trigger on public.chat_messages;
create trigger mark_chat_sender_read_trigger
after insert on public.chat_messages
for each row execute function public.mark_chat_sender_read();

drop policy if exists "chat_members_update_own_read" on public.chat_members;
create policy "chat_members_update_own_read"
on public.chat_members
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant update (last_read_at) on public.chat_members to authenticated;

revoke all on function public.can_chat_with(uuid) from public;
revoke all on function public.list_chat_contacts() from public;
revoke all on function public.get_or_create_direct_chat(uuid) from public;
revoke all on function public.get_staff_conversation() from public;
revoke all on function public.can_access_chat(uuid) from public;
revoke all on function public.mark_chat_read(uuid) from public;
revoke all on function public.list_chat_inbox() from public;
revoke all on function public.mark_chat_sender_read() from public;

grant execute on function public.can_chat_with(uuid) to authenticated;
grant execute on function public.list_chat_contacts() to authenticated;
grant execute on function public.get_or_create_direct_chat(uuid) to authenticated;
grant execute on function public.get_staff_conversation() to authenticated;
grant execute on function public.can_access_chat(uuid) to authenticated;
grant execute on function public.mark_chat_read(uuid) to authenticated;
grant execute on function public.list_chat_inbox() to authenticated;
