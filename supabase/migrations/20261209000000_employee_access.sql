begin;

create table public.memberships (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'employee' check (role in ('employee','admin')),
  status text not null default 'pending' check (status in ('pending','active','inactive'))
);
alter table public.memberships enable row level security;
revoke all on public.memberships from public, anon, authenticated;
grant select on public.memberships to authenticated;
create policy own_membership on public.memberships for select to authenticated using (id = auth.uid());

create function public.register_employee() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.memberships(id) values(new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.register_employee() from public, anon, authenticated;
create trigger register_employee after insert on auth.users for each row execute function public.register_employee();
insert into public.memberships(id) select id from auth.users on conflict do nothing;

create table public.access_events (
  id bigint generated always as identity primary key, actor uuid, subject uuid not null,
  action text not null, occurred_at timestamptz not null default now()
);
alter table public.access_events enable row level security;
revoke all on public.access_events from public, anon, authenticated;
create function public.log_membership_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.access_events(actor,subject,action) values(auth.uid(),new.id,
    old.role || '/' || old.status || ' -> ' || new.role || '/' || new.status);
  return new;
end;
$$;
revoke all on function public.log_membership_change() from public, anon, authenticated;
create trigger membership_change after update on public.memberships for each row execute function public.log_membership_change();

create function public.employee_directory(page_number integer default 0)
returns table(id uuid,email text,status text,role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.memberships m where m.id=auth.uid() and m.role='admin' and m.status='active') then
    raise exception 'Akses admin diperlukan' using errcode='42501';
  end if;
  return query select m.id,u.email::text,m.status,m.role from public.memberships m
    join auth.users u on u.id=m.id order by u.created_at desc,m.id limit 25 offset greatest(page_number,0)::bigint*25;
end;
$$;
create function public.set_employee_status(employee_id uuid, enable_account boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.memberships where id=auth.uid() and role='admin' and status='active' for share;
  if not found then raise exception 'Akses admin diperlukan' using errcode='42501'; end if;
  update public.memberships set status=case when enable_account then 'active' else 'inactive' end
    where id=employee_id and role='employee';
  if not found then raise exception 'Akun pegawai tidak ditemukan'; end if;
end;
$$;
revoke all on function public.employee_directory(integer), public.set_employee_status(uuid,boolean) from public,anon;
grant execute on function public.employee_directory(integer), public.set_employee_status(uuid,boolean) to authenticated;

alter table public.documents add column is_shared boolean not null default false;
alter table public.documents alter column is_shared set default true;
create function public.active_employee() returns boolean language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.memberships where id=auth.uid() and status='active')
$$;
revoke all on function public.active_employee() from public,anon;
grant execute on function public.active_employee() to authenticated;
drop policy "Users can read their own documents" on public.documents;
create policy read_documents on public.documents for select to authenticated
  using (public.active_employee() and (created_by=auth.uid() or is_shared));
drop policy "Users can add their own active documents" on public.documents;
create policy add_documents on public.documents for insert to authenticated
  with check (public.active_employee() and created_by=auth.uid() and status='active' and archived_at is null
    and file_path=auth.uid()::text || '/' || id::text);
revoke update(status,archived_at) on public.documents from authenticated;
drop policy "Owners can archive active documents" on public.documents;
create function public.change_own_document(document_id uuid, operation text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.memberships where id=auth.uid() and status='active') then
    raise exception 'Akun aktif diperlukan' using errcode='42501';
  end if;
  if operation='archive' then
    update public.documents set status='archived', archived_at=now() where id=document_id and created_by=auth.uid() and status='active';
  elsif operation='share' then
    update public.documents set is_shared=true where id=document_id and created_by=auth.uid() and is_shared=false;
  else raise exception 'Operasi tidak dikenal'; end if;
  if not found then raise exception 'Dokumen tidak dapat diubah' using errcode='42501'; end if;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,operation);
end;
$$;
revoke all on function public.change_own_document(uuid,text) from public,anon;
grant execute on function public.change_own_document(uuid,text) to authenticated;

drop policy "Users can download their own documents" on storage.objects;
create policy read_employee_files on storage.objects for select to authenticated
  using (bucket_id='documents' and public.active_employee() and
    ((storage.foldername(name))[1]=auth.uid()::text or exists(
      select 1 from public.documents d where d.file_path=storage.objects.name and d.is_shared)));
drop policy "Users can upload to their own folder" on storage.objects;
create policy upload_employee_files on storage.objects for insert to authenticated
  with check (bucket_id='documents' and public.active_employee() and (storage.foldername(name))[1]=auth.uid()::text);
drop policy "Users can clean up their own uploads" on storage.objects;
create policy remove_unregistered_upload on storage.objects for delete to authenticated
  using (bucket_id='documents' and public.active_employee() and (storage.foldername(name))[1]=auth.uid()::text
    and not exists(select 1 from public.documents d where d.file_path=storage.objects.name));
commit;
