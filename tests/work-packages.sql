-- Jalankan setelah seluruh migrasi di database uji terisolasi.
begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000044','paket@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000044',true);
do $$ begin
  begin
    insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source)
      values ('Paket uji','P4',2026,'Persiapan','Perencanaan','APBD');
    raise exception 'Akun pending berhasil membuat paket';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.memberships set status='active',role='admin' where id='00000000-0000-4000-8000-000000000044';
set local role authenticated;
do $$
declare package_uuid uuid; custom_folder uuid; test_doc uuid := gen_random_uuid();
begin
  insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source,change_kind)
    values ('Paket uji','P4',2026,'Berjalan','Perencanaan','APBD-P','Perubahan') returning id into package_uuid;
  if not exists(select from public.package_summary where id=package_uuid and budget_source='APBD-P' and change_kind='Perubahan')
    or exists(select from public.package_summary where id=package_uuid and budget_source='APBD')
  then raise exception 'Paket Perencanaan tidak sesuai dengan sumber anggaran Pelaksanaan'; end if;
  begin
    insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source,change_kind)
      values ('Paket uji','P4',2026,'Persiapan','Perencanaan','APBD','Perubahan');
    raise exception 'Keterangan APBD-P diterima untuk APBD';
  exception when check_violation then null; end;
  if (select array_agg(name order by position) from public.document_folders where package_id=package_uuid)
     is distinct from array['Usulan','Data Survey','Dokumen','RAB','Gambar','RKS','EE']
  then raise exception 'Folder standar tidak sesuai'; end if;
  custom_folder := public.add_package_folder(package_uuid, '  Berita   Acara ');
  if not exists(select from public.document_folders where id=custom_folder and name='Berita Acara' and position=8)
  then raise exception 'Folder tambahan tidak sesuai'; end if;
  begin
    perform public.add_package_folder(package_uuid, 'berita acara');
    raise exception 'Duplikat folder tambahan diterima';
  exception when unique_violation then null; end;
  begin
    perform public.add_package_folder(package_uuid, ' rAb ');
    raise exception 'Duplikat folder standar diterima';
  exception when unique_violation then null; end;
  begin
    perform public.add_package_folder(package_uuid, E' \t ');
    raise exception 'Nama folder kosong diterima';
  exception when invalid_parameter_value then null; end;
  insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,folder_id)
    values(test_doc,'Uji','uji.pdf',auth.uid()::text||'/'||test_doc,'application/pdf',10,auth.uid(),custom_folder);
  if not exists(select from public.package_summary where id=package_uuid and file_count=1 and filled=0 and cardinality(folder_names)=0)
  then raise exception 'Folder tambahan mengubah kelengkapan standar atau total dokumen salah'; end if;
  perform set_config('test.folder_package',package_uuid::text,true);
  begin
    insert into public.work_packages(name,code,fiscal_year,status,stage)
      values ('Paket uji','P4',2026,'Berjalan','Pelaksanaan');
    raise exception 'Pelaksanaan tanpa sumber anggaran berhasil dibuat';
  exception when check_violation then null; end;
end $$;
reset role;
update public.memberships set status='inactive' where id='00000000-0000-4000-8000-000000000044';
set local role authenticated;
do $$ begin
  if exists(select from public.work_packages) or exists(select from public.document_folders)
  then raise exception 'Akun nonaktif dapat membaca paket'; end if;
  begin
    perform public.add_package_folder(current_setting('test.folder_package')::uuid,'Folder');
    raise exception 'Akun nonaktif dapat membuat folder';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
