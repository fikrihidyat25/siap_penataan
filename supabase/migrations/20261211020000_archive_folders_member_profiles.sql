begin;
create table public.archive_folders(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 80)
);
create unique index archive_folder_names on public.archive_folders(lower(name));
alter table public.archive_folders enable row level security;
revoke all on public.archive_folders from public,anon,authenticated;
grant select on public.archive_folders to authenticated;
create policy read_archive_folders on public.archive_folders for select to authenticated using(public.active_employee());
create function public.create_archive_folder(folder_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare folder uuid;
begin
 perform public.require_package_admin();
 insert into public.archive_folders(name) values(trim(folder_name)) returning id into folder;
 insert into public.access_events(actor,subject,action) values(auth.uid(),folder,'create_archive_folder');
 return folder;
end $$;
alter table public.documents add column archive_folder_id uuid references public.archive_folders,
 add constraint archive_folder_document check(archive_folder_id is null or (folder_id is null and status='archived' and archived_at is not null));
create index archive_folder_documents on public.documents(archive_folder_id,created_at desc) where status='archived';
create policy upload_archive_document on public.documents for insert to authenticated with check(
 archive_folder_id is not null and created_by=auth.uid() and file_path=auth.uid()::text||'/'||id::text and is_shared
 and exists(select 1 from public.memberships m where m.id=auth.uid() and m.role='admin' and m.status='active'));
create function public.log_archive_upload() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.access_events(actor,subject,action) values(auth.uid(),new.id,'upload_archive_document'); return new; end $$;
revoke all on function public.log_archive_upload() from public,anon,authenticated;
create trigger archive_upload after insert on public.documents for each row when(new.archive_folder_id is not null) execute function public.log_archive_upload();

alter table public.memberships add column full_name text check(length(full_name) between 1 and 150),
 add column job_title text check(length(job_title) between 1 and 150);
drop trigger membership_change on public.memberships;
create trigger membership_change after update of role,status on public.memberships
 for each row when(old.role is distinct from new.role or old.status is distinct from new.status)
 execute function public.log_membership_change();
create function public.member_directory(page_number integer) returns table(id uuid,email text,role text,status text,full_name text,job_title text,total bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.memberships m where m.id=auth.uid() and m.role='admin' and m.status='active') then raise insufficient_privilege; end if;
 return query select m.id,u.email::text,m.role,m.status,m.full_name,m.job_title,count(*) over()
 from public.memberships m join auth.users u on u.id=m.id order by u.created_at desc,m.id limit 25 offset greatest(page_number,0)::bigint*25;
end $$;
create function public.update_member_profile(member_id uuid,person_name text,position_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.require_package_admin();
 update public.memberships set full_name=nullif(trim(person_name),''),job_title=nullif(trim(position_name),'') where id=member_id;
 if not found then raise no_data_found; end if;
 insert into public.access_events(actor,subject,action) values(auth.uid(),member_id,'edit_member_profile');
end $$;
revoke all on function public.update_member_profile(uuid,text,text),public.member_directory(integer),public.create_archive_folder(text) from public,anon;
grant execute on function public.update_member_profile(uuid,text,text),public.member_directory(integer),public.create_archive_folder(text) to authenticated;
commit;
