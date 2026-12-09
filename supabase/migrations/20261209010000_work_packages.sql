begin;

create table public.work_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  code text not null check (length(trim(code)) between 1 and 80),
  fiscal_year integer not null check (fiscal_year between 1000 and 9999),
  stage text not null check (stage in ('Perencanaan','Pelaksanaan','Pencairan')),
  budget_source text,
  status text not null check (length(trim(status)) between 1 and 100),
  description text not null default '' check (length(description) <= 2000),
  search_text text generated always as (name || E'\n' || code) stored,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users,
  check (case when stage = 'Pelaksanaan' then budget_source is not null and budget_source in ('APBD','APBD-P') else budget_source is null end)
);
create index work_packages_stage_list on public.work_packages(stage,budget_source,created_at desc,id);

create table public.document_folders (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.work_packages,
  name text not null,
  position smallint not null check (position between 1 and 7),
  unique(package_id,position),
  unique(package_id,name)
);
alter table public.documents add column folder_id uuid references public.document_folders;
create index documents_folder_status on public.documents(folder_id,status,created_at desc);

create function public.initialize_package() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.document_folders(package_id,name,position)
    select new.id, folder, ord from unnest(array['Usulan','Data Survey','Dokumen','RAB','Gambar','RKS','EE'])
      with ordinality as folders(folder,ord);
  insert into public.access_events(actor,subject,action) values(new.created_by,new.id,'create_package');
  return new;
end;
$$;
revoke all on function public.initialize_package() from public,anon,authenticated;
create trigger initialize_package after insert on public.work_packages for each row execute function public.initialize_package();

alter table public.work_packages enable row level security;
alter table public.document_folders enable row level security;
revoke all on public.work_packages,public.document_folders from public,anon,authenticated;
grant select on public.work_packages,public.document_folders to authenticated;
create policy read_packages on public.work_packages for select to authenticated using (public.active_employee());
create policy read_folders on public.document_folders for select to authenticated using (public.active_employee());
grant insert(name,code,fiscal_year,stage,budget_source,status,description) on public.work_packages to authenticated;
create policy create_packages on public.work_packages for insert to authenticated
  with check (public.active_employee() and created_by = auth.uid());

commit;
