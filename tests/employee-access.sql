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
rollback;
