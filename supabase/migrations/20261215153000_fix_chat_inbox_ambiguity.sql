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
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_staff_id uuid;
begin
  if v_me is null then
    raise exception 'Musisz być zalogowany' using errcode = '42501';
  end if;

  select staff_conversation.id
  into v_staff_id
  from public.chat_conversations staff_conversation
  where staff_conversation.kind = 'staff'
  order by staff_conversation.created_at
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
      profile.id,
      profile.first_name,
      profile.last_name,
      profile.role::text as role,
      profile.avatar_url,
      case
        when profile.role::text = 'coach' then (
          select string_agg(coach_team.name::text, ', ' order by coach_team.name)
          from public.teams coach_team
          where coach_team.coach_id = profile.id
        )
        when profile.role::text = 'parent' then (
          select string_agg(parent_team.name::text, ', ' order by parent_team.name)
          from (
            select distinct team.name
            from public.parent_children relation
            join public.profiles child on child.id = relation.child_id
            join public.teams team on team.id = child.team_id
            where relation.parent_id = profile.id
            union
            select team.name
            from public.teams team
            where team.id = profile.team_id
          ) parent_team
        )
        else (
          select team.name::text
          from public.teams team
          where team.id = profile.team_id
        )
      end as team_name
    from public.profiles profile
    where public.can_chat_with(profile.id)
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
      staff_conversation.id as conversation_id,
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
        where message.conversation_id = staff_conversation.id
          and message.sender_id <> v_me
          and message.created_at > own_member.last_read_at
      ), 0)::bigint as unread_count
    from public.chat_conversations staff_conversation
    join public.chat_members own_member
      on own_member.conversation_id = staff_conversation.id
      and own_member.user_id = v_me
    left join lateral (
      select message.content, message.created_at
      from public.chat_messages message
      where message.conversation_id = staff_conversation.id
      order by message.created_at desc, message.id desc
      limit 1
    ) latest on true
    where staff_conversation.kind = 'staff'
      and staff_conversation.id = v_staff_id
      and public.can_access_chat(staff_conversation.id)
  ),
  inbox_rows as (
    select
      direct_row.contact_id,
      direct_row.conversation_id,
      direct_row.kind,
      direct_row.first_name,
      direct_row.last_name,
      direct_row.role,
      direct_row.team_name,
      direct_row.avatar_url,
      direct_row.last_message,
      direct_row.last_message_at,
      direct_row.unread_count
    from direct_rows direct_row
    union all
    select
      staff_row.contact_id,
      staff_row.conversation_id,
      staff_row.kind,
      staff_row.first_name,
      staff_row.last_name,
      staff_row.role,
      staff_row.team_name,
      staff_row.avatar_url,
      staff_row.last_message,
      staff_row.last_message_at,
      staff_row.unread_count
    from staff_rows staff_row
  )
  select
    inbox_row.contact_id,
    inbox_row.conversation_id,
    inbox_row.kind,
    inbox_row.first_name,
    inbox_row.last_name,
    inbox_row.role,
    inbox_row.team_name,
    inbox_row.avatar_url,
    inbox_row.last_message,
    inbox_row.last_message_at,
    inbox_row.unread_count
  from inbox_rows inbox_row
  order by
    (inbox_row.last_message_at is not null) desc,
    inbox_row.last_message_at desc nulls last,
    inbox_row.last_name nulls last,
    inbox_row.first_name nulls last;
end;
$$;
