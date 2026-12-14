-- Jalankan pada database uji terisolasi. Seluruh perubahan dibatalkan.
begin;
insert into auth.users(id,email)
select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'peran'||i||'@example.invalid'
from generate_series(1,7) i;
update public.memberships set status='active' where id::text like '00000000-0000-4000-8000-%';
update public.memberships set role='admin' where id='00000000-0000-4000-8000-000000000007';
insert into storage.objects(bucket_id,name) values ('letter-originals','00000000-0000-4000-8000-000000000007/asli.pdf'),('letter-originals','00000000-0000-4000-8000-000000000007/revisi.pdf');
set local role authenticated;
do $$
declare pkg uuid; l uuid; v integer:=0; token uuid; user_id uuid; protected boolean; uid_prefix text:='00000000-0000-4000-8000-';
begin
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000007',true);
  insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source) values('Paket uji','UJI',2026,'Berjalan','Perencanaan','APBD') returning id into pkg;
  for i in 2..6 loop
    perform public.assign_letter_duty(pkg,(uid_prefix||lpad(i::text,12,'0'))::uuid,i);
  end loop;
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000007',true);
  l:=public.save_uploaded_letter(null,pkg,0,'Pengajuan pencairan','UJI-1','Pencairan','PPK',array[]::uuid[],auth.uid()::text||'/asli.pdf','asli.pdf');
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000002',true);
  begin perform public.delete_letter_draft(l,0); raise exception 'Pegawai menghapus draf'; exception when insufficient_privilege then null; end;
  begin perform public.act_on_letter(l,0,'advance',''); raise exception 'Pegawai mengajukan surat'; exception when insufficient_privilege then null; end;
  begin perform public.save_uploaded_letter(null,pkg,0,'Surat umum','1','Uji','PPK',array[]::uuid[],'x','x.pdf'); raise exception 'Pegawai mengunggah surat'; exception when insufficient_privilege then null; end;
  if exists(select from public.letter_drafts where id=l) then raise exception 'Draf terlihat oleh pemeriksa sebelum diajukan'; end if;
  protected:=false;
  begin perform public.assign_letter_duty(pkg,auth.uid(),6); exception when others then protected:=true; end;
  if not protected then raise exception 'Pegawai dapat memberi penugasan sendiri'; end if;
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000007',true);
  begin perform public.delete_letter_draft(l,1); raise exception 'Versi berbeda dapat dihapus'; exception when no_data_found then null; end;
  if not exists(select from public.letter_list where id=l and not returned and not in_inbox) then raise exception 'Draf baru tidak muncul'; end if;
  perform public.delete_letter_draft(l,0);
  if exists(select from public.letter_list where id=l) then raise exception 'Draf masih muncul'; end if;
  begin perform 1 from public.deleted_letter_drafts; raise exception 'Salinan draf dapat diakses'; exception when insufficient_privilege then null; end;
  l:=public.save_uploaded_letter(null,pkg,0,'Pengajuan pencairan','UJI-1','Pencairan','PPK',array[]::uuid[],auth.uid()::text||'/asli.pdf','asli.pdf');
  perform public.act_on_letter(l,0,'advance',''); v:=1;
  begin perform public.delete_letter_draft(l,v); raise exception 'Surat diproses dapat dihapus'; exception when no_data_found then null; end;
  protected:=false;
  begin perform public.act_on_letter(l,1,'advance',''); exception when others then protected:=true; end;
  if not protected then raise exception 'Tahap yang salah diterima'; end if;
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000002',true);
  if not exists(select from public.letter_inbox where id=l) then raise exception 'Surat tidak masuk daftar pemeriksa'; end if;
  perform public.act_on_letter(l,v,'revise','Perbaiki isi'); v:=v+1;
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000007',true);
  if not exists(select from public.letter_inbox where id=l) then raise exception 'Revisi belum diterima admin'; end if;
  if not exists(select from public.letter_list where id=l and returned and in_inbox) then raise exception 'Status revisi hilang'; end if;
  begin perform public.delete_letter_draft(l,v); raise exception 'Revisi dapat dihapus'; exception when no_data_found then null; end;
  perform public.save_uploaded_letter(l,pkg,v,'Pengajuan pencairan','UJI-1','Pencairan','PPK',array[]::uuid[],auth.uid()::text||'/revisi.pdf','revisi.pdf');v:=v+1;
  for i in 1..6 loop
    perform set_config('request.jwt.claim.sub',uid_prefix||lpad((case when i=1 then 7 else i end)::text,12,'0'),true);
    perform public.act_on_letter(l,v,'advance','');v:=v+1;
    if i<6 and exists(select from public.letter_drafts where id=l and verification is not null) then raise exception 'QR terbit sebelum final'; end if;
  end loop;
  select verification into strict token from public.letter_drafts where id=l and step=6;
  if not exists(select from public.letter_drafts where id=l and jsonb_array_length(final_record->'approvals')=2 and source_name='revisi.pdf' and final_record->>'body'='') then raise exception 'Salinan final tidak sesuai'; end if;
  if (select count(*) from public.verify_letter(token))<>1 then raise exception 'Verifikasi surat final gagal'; end if;
  if (select count(*) from public.letter_events where letter_id=l)<>8 then raise exception 'Riwayat tidak lengkap'; end if;
  perform set_config('request.jwt.claim.sub',uid_prefix||'000000000007',true);
  protected:=false;
  begin perform public.save_uploaded_letter(l,pkg,v,'Surat umum','9','Ubah','PPK',array[]::uuid[],auth.uid()::text||'/revisi.pdf','revisi.pdf'); exception when others then protected:=true;end;
  if not protected then raise exception 'Surat final dapat diedit'; end if;
  begin perform public.delete_letter_draft(l,v); raise exception 'Surat final dapat dihapus'; exception when no_data_found then null; end;
  if not exists(select from public.package_summary where id=pkg and disbursement_step=6 and letter_count=1) then raise exception 'Ringkasan pencairan tidak sesuai'; end if;
  if not exists(select from public.work_activity where href='/surat/'||l) then raise exception 'Aktivitas surat tidak tercatat'; end if;
  if exists(select from public.verify_letter(gen_random_uuid())) then raise exception 'Token lain memberikan hasil'; end if;
end $$;
reset role;
do $$ begin
  if not exists(select from public.deleted_letter_drafts d join public.access_events a
    on a.subject=d.id and a.actor=d.deleted_by where a.action='delete_letter_draft'
    and d.snapshot->>'number'='UJI-1') then raise exception 'Audit atau salinan draf hilang'; end if;
end $$;
rollback;
