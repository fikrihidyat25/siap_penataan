begin;
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000000051','profil-admin@example.invalid'),
('00000000-0000-4000-8000-000000000052','profil-pegawai@example.invalid');
update public.memberships set status='active', role=case when id='00000000-0000-4000-8000-000000000051' then 'admin' else 'employee' end
where id in ('00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000052');
set local role authenticated;
do $$
declare
 admin_id uuid:='00000000-0000-4000-8000-000000000051';
 employee uuid:='00000000-0000-4000-8000-000000000052';
 folder uuid; doc uuid:=gen_random_uuid();
begin
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 folder:=public.create_archive_folder('Laporan');
 perform public.update_member_profile(employee,'Nama Uji','Pengawas');
 if not exists(select from public.member_directory(0) where id=employee and full_name='Nama Uji' and job_title='Pengawas' and total>=2)
 then raise exception 'Profil atau jumlah tidak sesuai'; end if;
 insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,archive_folder_id,status,archived_at)
 values(doc,'Laporan','laporan.pdf',admin_id::text||'/'||doc,'application/pdf',100,admin_id,folder,'archived',now());
 perform set_config('request.jwt.claim.sub',employee::text,true);
 if not exists(select from public.documents where archive_folder_id=folder and status='archived') then raise exception 'Arsip bersama tidak terlihat'; end if;
 begin perform public.update_member_profile(admin_id,'Ganti','Ganti'); raise exception 'Profil admin terbuka'; exception when insufficient_privilege then null; end;
 begin perform public.create_archive_folder('Ditolak'); raise exception 'Pegawai membuat folder'; exception when insufficient_privilege then null; end;
 doc:=gen_random_uuid();
 begin
 insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,archive_folder_id,status,archived_at)
 values(doc,'Laporan','laporan.pdf',employee::text||'/'||doc,'application/pdf',100,employee,folder,'archived',now());
 raise exception 'Pegawai mengunggah arsip langsung'; exception when insufficient_privilege then null; end;
end $$;
rollback;
