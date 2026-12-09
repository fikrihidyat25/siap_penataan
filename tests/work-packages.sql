-- Jalankan setelah seluruh migrasi di database uji terisolasi.
begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000044','paket@example.invalid');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000044',true);
do $$ begin
  begin
    insert into public.work_packages(name,code,fiscal_year,status,stage)
      values ('Paket uji','P4',2026,'Persiapan','Perencanaan');
    raise exception 'Akun pending berhasil membuat paket';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.memberships set status='active' where id='00000000-0000-4000-8000-000000000044';
set local role authenticated;
do $$
declare package_uuid uuid;
begin
  insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source)
    values ('Paket uji','P4',2026,'Berjalan','Pelaksanaan','APBD-P') returning id into package_uuid;
  if (select array_agg(name order by position) from public.document_folders where package_id=package_uuid)
     is distinct from array['Usulan','Data Survey','Dokumen','RAB','Gambar','RKS','EE']
  then raise exception 'Folder standar tidak sesuai'; end if;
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
end $$;
rollback;
