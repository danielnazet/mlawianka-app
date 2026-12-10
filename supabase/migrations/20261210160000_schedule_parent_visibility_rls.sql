create or replace function public.can_view_schedule_team(schedule_team_id integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    schedule_team_id is null
    or exists (
      select 1
      from public.profiles me
      where me.id = (select auth.uid())
        and (
          me.role = 'admin'
          or (
            me.role = 'coach'
            and (
              me.team_id = schedule_team_id
              or exists (
                select 1
                from public.teams team
                where team.id = schedule_team_id
                  and team.coach_id = me.id
              )
            )
          )
          or (
            me.role = 'player'
            and me.team_id = schedule_team_id
          )
          or (
            me.role = 'parent'
            and exists (
              select 1
              from public.parent_children relation
              join public.profiles child on child.id = relation.child_id
              where relation.parent_id = me.id
                and child.team_id = schedule_team_id
            )
          )
        )
    );
$$;

revoke all on function public.can_view_schedule_team(integer) from public;
grant execute on function public.can_view_schedule_team(integer) to authenticated;

drop policy if exists "Mecze są widoczne dla wszystkich" on public.matches;
drop policy if exists "Mecze są widoczne dla zalogowanych" on public.matches;
drop policy if exists "Treningi są widoczne dla wszystkich" on public.trainings;
drop policy if exists "Treningi są widoczne dla zalogowanych" on public.trainings;
drop policy if exists "Ogólne mecze są widoczne anonimowo" on public.matches;
drop policy if exists "Terminarz meczów według uprawnień" on public.matches;
drop policy if exists "Ogólne treningi są widoczne anonimowo" on public.trainings;
drop policy if exists "Terminarz treningów według uprawnień" on public.trainings;

create policy "Ogólne mecze są widoczne anonimowo"
on public.matches
for select
to anon
using (team_id is null);

create policy "Terminarz meczów według uprawnień"
on public.matches
for select
to authenticated
using (public.can_view_schedule_team(team_id));

create policy "Ogólne treningi są widoczne anonimowo"
on public.trainings
for select
to anon
using (team_id is null);

create policy "Terminarz treningów według uprawnień"
on public.trainings
for select
to authenticated
using (public.can_view_schedule_team(team_id));
