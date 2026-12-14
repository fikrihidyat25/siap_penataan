-- PostgreSQL terisolasi dengan kedua migrasi terpasang. Seluruh perubahan dibatalkan.
begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000011','admin@example.invalid'),
 ('00000000-0000-4000-8000-000000000012','pegawai@example.invalid'),
 ('00000000-0000-4000-8000-000000000013','pemilik@example.invalid');
update public.memberships set role='admin',status='active' where id='00000000-0000-4000-8000-000000000011';
update public.memberships set status='active' where id='00000000-0000-4000-8000-000000000013';
insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,is_shared)
select gen_random_uuid(),'Contoh','contoh.pdf','00000000-0000-4000-8000-000000000013/'||v,'application/pdf',10,
'00000000-0000-4000-8000-000000000013',v='bersama' from (values ('bersama'),('pribadi')) s(v);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
do $$ begin
 if exists(select from public.documents) then raise exception 'Akun belum aktif bisa membaca dokumen'; end if;
 begin perform public.set_employee_status(auth.uid(),true); raise exception 'Pegawai bisa mengaktifkan diri'; exception when insufficient_privilege then null; end;
 begin perform public.employee_directory(); raise exception 'Direktori terbuka untuk pegawai'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select public.set_employee_status('00000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
do $$ begin
 if (select count(*) from public.documents)<>1 then raise exception 'Cakupan baca salah'; end if;
 begin perform public.change_own_document((select id from public.documents limit 1),'archive'); raise exception 'Nonpemilik dapat mengarsipkan'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000013',true);
do $$ begin
 begin perform public.change_own_document((select id from public.documents where not is_shared),'share'); raise exception 'Pegawai dapat membagikan'; exception when insufficient_privilege then null; end;
 begin perform public.change_own_document((select id from public.documents where is_shared),'archive'); raise exception 'Pegawai dapat mengarsipkan'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select public.set_employee_status('00000000-0000-4000-8000-000000000012',false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
do $$ begin if exists(select from public.documents) then raise exception 'Akun nonaktif masih bisa membaca'; end if; end $$;
do $$ begin
 begin perform public.remove_employee('00000000-0000-4000-8000-000000000013'); raise exception 'Pegawai menghapus akun'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
do $$
declare target uuid:='00000000-0000-4000-8000-000000000013'; pkg uuid;
begin
 begin perform public.remove_employee(auth.uid()); raise exception 'Admin menghapus diri'; exception when no_data_found then null; end;
 insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source)
 values('Uji pengguna','USR',2026,'Berjalan','Perencanaan','APBD') returning id into pkg;
 perform public.assign_letter_duty(pkg,target,2);
 if public.remove_employee(target)<>1 then raise exception 'Penugasan belum dilepas'; end if;
 if exists(select from public.package_officers where user_id=target)
 or exists(select from public.member_directory(0) where id=target)
 or exists(select from public.employee_directory() where id=target) then raise exception 'Pegawai masih terdaftar'; end if;
 begin perform public.remove_employee(target); raise exception 'Terhapus dua kali'; exception when no_data_found then null; end;
 perform public.remove_employee('00000000-0000-4000-8000-000000000012');
 perform set_config('request.jwt.claim.sub',target::text,true);
 if public.active_employee() or exists(select from public.documents) then raise exception 'Akses masih terbuka'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.documents where created_by='00000000-0000-4000-8000-000000000013')<>2
 or not exists(select from public.access_events where subject='00000000-0000-4000-8000-000000000013' and action='remove_employee')
 then raise exception 'Dokumen atau audit hilang'; end if;
end $$;
rollback;
