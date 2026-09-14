-- Allow unlogged guests (anon) and authenticated users to view trainings (needed for Orlik public schedule)
drop policy if exists "Treningi są widoczne dla zalogowanych" on public.trainings;
drop policy if exists "Treningi są widoczne dla wszystkich" on public.trainings;

create policy "Treningi są widoczne dla wszystkich"
  on public.trainings for select
  to anon, authenticated
  using (true);
