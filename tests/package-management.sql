begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000021','admin@example.invalid'),
 ('00000000-0000-4000-8000-000000000022','staff@example.invalid');
update public.memberships set status='active', role=case when id='00000000-0000-4000-8000-000000000021' then 'admin' else 'employee' end
where id in ('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000022');
set local role authenticated;
do $$
declare
 admin_id uuid:='00000000-0000-4000-8000-000000000021';
 staff_id uuid:='00000000-0000-4000-8000-000000000022';
 details jsonb:='{"name":"REHAB SDN 01","code":"A01","fiscal_year":2027,"status":"REHAB","budget_source":"APBD-P","change_kind":"Paket baru","description":"123"}';
 pkg uuid;
begin
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 pkg:=public.save_work_package(null,details,null);
 if not exists(select from public.package_summary where id=pkg and stage='Perencanaan' and budget_source='APBD-P' and change_kind='Paket baru')
 then raise exception 'Paket baru tidak tampil di Pelaksanaan APBD-P'; end if;
 begin perform public.save_work_package(null,details||'{"budget_source":"APBD"}',null); raise exception 'Keterangan APBD-P diterima untuk APBD'; exception when check_violation then null; end;
 if (select count(*) from public.document_folders where package_id=pkg)<>7 then raise exception 'Folder tidak lengkap'; end if;
 perform set_config('request.jwt.claim.sub',staff_id::text,true);
 begin perform public.save_work_package(null,details,null); raise exception 'Pegawai membuat paket'; exception when insufficient_privilege then null; end;
 begin perform public.add_package_folder(pkg,'Folder'); raise exception 'Pegawai menambah folder'; exception when insufficient_privilege then null; end;
 begin insert into public.work_packages(name,code,status,fiscal_year,stage,budget_source) values('Uji','A','Aktif',2026,'Perencanaan','APBD'); raise exception 'Pegawai insert paket'; exception when insufficient_privilege then null; end;
 begin perform public.promote_employee(staff_id); raise exception 'Promosi sendiri'; exception when insufficient_privilege then null; end;
 begin perform public.delete_work_package(pkg); raise exception 'Pegawai menghapus paket'; exception when insufficient_privilege then null; end;
 begin perform public.save_work_package(pkg,details,details); raise exception 'Pegawai mengedit paket'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 perform public.save_work_package(pkg,details||'{"name":"Revisi"}',details);
 begin perform public.save_work_package(pkg,details,details); raise exception 'Edit kedaluwarsa'; exception when serialization_failure then null; end;
 perform public.promote_employee(staff_id);
 perform set_config('request.jwt.claim.sub',staff_id::text,true);
 perform public.delete_work_package(pkg);
 if exists(select 1 from public.package_summary where id=pkg) then raise exception 'Paket masih tampil'; end if;
end $$;
rollback;
