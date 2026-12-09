begin;

create table public.letter_drafts (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.work_packages(id),
  number text not null default '' check (char_length(number) <= 100),
  subject text not null check (char_length(trim(subject)) between 1 and 200),
  recipient text not null check (char_length(trim(recipient)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 20000),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index letter_drafts_owner_created on public.letter_drafts(created_by, created_at desc, id);

alter table public.letter_drafts enable row level security;
revoke all on public.letter_drafts from public, anon, authenticated;
grant select on public.letter_drafts to authenticated;
grant insert(package_id, number, subject, recipient, body) on public.letter_drafts to authenticated;
grant update(package_id, number, subject, recipient, body) on public.letter_drafts to authenticated;
create policy read_own_letter_drafts on public.letter_drafts
  for select to authenticated using (public.active_employee() and created_by = auth.uid());
create policy create_own_letter_drafts on public.letter_drafts
  for insert to authenticated with check (
    public.active_employee() and created_by = auth.uid()
    and exists (select 1 from public.work_packages where id = package_id)
  );
create policy edit_own_letter_drafts on public.letter_drafts
  for update to authenticated using (public.active_employee() and created_by = auth.uid())
  with check (
    public.active_employee() and created_by = auth.uid()
    and exists (select 1 from public.work_packages where id = package_id)
  );

commit;
