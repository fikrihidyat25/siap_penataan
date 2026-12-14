begin;

create function public.active_admin() returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.memberships where id=auth.uid() and status='active' and role='admin')
$$;
revoke all on function public.active_admin() from public,anon;
grant execute on function public.active_admin() to authenticated;

create policy admin_document_writes on public.documents as restrictive for insert to authenticated
 with check ((select public.active_admin()));
create policy admin_package_writes on public.work_packages as restrictive for insert to authenticated
 with check ((select public.active_admin()));
create policy admin_file_uploads on storage.objects as restrictive for insert to authenticated
 with check (bucket_id not in ('documents','letter-originals') or (select public.active_admin()));
create policy admin_file_removal on storage.objects as restrictive for delete to authenticated
 using (bucket_id not in ('documents','letter-originals') or (select public.active_admin()));
create policy admin_file_updates on storage.objects as restrictive for update to authenticated
 using (bucket_id not in ('documents','letter-originals') or (select public.active_admin()))
 with check (bucket_id not in ('documents','letter-originals') or (select public.active_admin()));

-- Admins can take over prior drafts, including returned letters from former uploaders.
create policy admin_letter_access on public.letter_drafts for select to authenticated
 using ((select public.active_admin()));

create or replace function public.save_work_package(pkg uuid, details jsonb, previous jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.work_packages; saved uuid;
begin
  perform public.require_package_admin();
 select * into p from jsonb_populate_record(null::public.work_packages,details);
 if pkg is null then
   insert into public.work_packages(name,code,status,fiscal_year,description,stage,budget_source,change_kind)
     values(p.name,p.code,p.status,p.fiscal_year,p.description,'Perencanaan',p.budget_source,p.change_kind) returning id into saved;
 else
   update public.work_packages w set name=p.name,code=p.code,status=p.status,fiscal_year=p.fiscal_year,
     description=p.description,budget_source=p.budget_source,change_kind=p.change_kind
     where w.id=pkg and to_jsonb(w) @> previous returning id into saved;
   if not found then raise serialization_failure; end if;
   insert into public.access_events(actor,subject,action) values(auth.uid(),pkg,'edit_package');
 end if;
 return saved;
end $$;

create or replace function public.add_package_folder(pkg uuid, folder_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  clean_name text := trim(regexp_replace(folder_name, '[[:space:]]+', ' ', 'g'));
  folder_id uuid;
begin
  perform public.require_package_admin();
  if clean_name is null or char_length(clean_name) not between 1 and 80 then
    raise exception 'Nama folder harus terdiri dari 1 sampai 80 karakter' using errcode = '22023';
  end if;

  -- Serialize additions to the same package before choosing the next position.
  perform 1 from public.work_packages where id = pkg for update;
  if not found then
    raise exception 'Paket tidak ditemukan' using errcode = 'P0002';
  end if;
  insert into public.document_folders(package_id, name, position)
    select pkg, clean_name, greatest(7, max(f.position)) + 1
    from public.document_folders f where f.package_id = pkg
    returning id into folder_id;
  insert into public.access_events(actor, subject, action)
    values(auth.uid(), pkg, 'create_folder:' || folder_id);
  return folder_id;
end $$;

create or replace function public.lock_document_for_management(document_id uuid) returns public.documents
language plpgsql set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  doc public.documents;
begin
  perform public.require_package_admin();
  select d.* into doc from public.documents d where d.id = document_id
    and (d.created_by = actor_id or d.is_shared or (d.delete_pending and d.delete_requested_by = actor_id))
    for update;
  return doc;
end $$;

create or replace function public.change_own_document(document_id uuid, operation text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_package_admin();
  if operation='archive' then
    update public.documents set status='archived', archived_at=now() where id=document_id and (created_by=auth.uid() or is_shared) and not delete_pending and status='active';
  elsif operation='share' then
    update public.documents set is_shared=true where id=document_id and created_by=auth.uid() and is_shared=false;
  else raise exception 'Operasi tidak dikenal'; end if;
  if not found then raise exception 'Dokumen tidak dapat diubah' using errcode='42501'; end if;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,operation);
end;
$$;

create or replace function public.save_letter(letter uuid, pkg uuid, expected integer, kind text, num text, title text, destination text, content text, files uuid[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform public.require_package_admin();
  if files is null or cardinality(files)>100 or cardinality(files)<>(select count(*) from public.documents d join public.document_folders f on f.id=d.folder_id
    where f.package_id=pkg and d.id=any(files) and d.is_shared and d.status='active') then raise exception 'Lampiran harus berupa dokumen aktif bersama dalam paket'; end if;
  if letter is null then
    insert into public.letter_drafts(package_id,template,number,subject,recipient,body,attachments)
      values(pkg,kind,trim(num),trim(title),trim(destination),content,files) returning id into result;
  else
    update public.letter_drafts set template=kind,number=trim(num),subject=trim(title),recipient=trim(destination),
      body=content,attachments=files,version=version+1,updated_at=now()
      where id=letter and package_id=pkg and step=0 and version=expected returning id into result;
    if result is null then raise exception 'Draf berubah atau tidak dapat diedit'; end if;
  end if;
  return result;
end $$;

create or replace function public.link_letter_package(letter uuid,pkg uuid,expected integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.require_package_admin();
  update public.letter_drafts l set package_id=pkg,version=version+1,updated_at=now()
  where id=letter and version=expected and step=0 and cardinality(attachments)=0
    and not exists(select from public.letter_events where letter_id=l.id);
  if not found then raise exception 'Gunakan draf tanpa lampiran yang belum pernah diajukan.'; end if;
  insert into public.access_events(actor,subject,action) values(auth.uid(),letter,'link_package:'||pkg);
end $$;

create or replace function public.save_uploaded_letter(letter uuid,pkg uuid,expected integer,kind text,num text,title text,destination text,
 files uuid[],original_path text,original_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
  perform public.require_package_admin();
 if original_path is null or (split_part(original_path,'/',1)<>auth.uid()::text and not exists(select 1 from public.letter_drafts where id=letter and source_path=original_path and step=0))
 or original_name is null or length(original_name) not between 1 and 255 or lower(right(original_name,4))<>'.pdf'
 or not exists(select 1 from storage.objects where bucket_id='letter-originals' and name=original_path)
 then raise exception 'Unggah berkas PDF surat terlebih dahulu.'; end if;
 if nullif(trim(num),'') is null then raise exception 'Isi nomor surat.'; end if;
 saved:=public.save_letter(letter,pkg,expected,kind,num,title,destination,'',files);
 update public.letter_drafts set source_path=original_path,source_name=original_name where id=saved;
 insert into public.access_events(actor,subject,action) values(auth.uid(),saved,'save_uploaded_letter');
 return saved;
end $$;

create or replace function public.act_on_letter(letter uuid, expected integer, decision text, remarks text)
returns void language plpgsql security definer set search_path='' as $$
declare l public.letter_drafts; required_duty integer; actor_name text; next_step integer; frozen jsonb;
begin
  perform 1 from public.memberships where id=auth.uid() and status='active' for share;
  if not found then raise exception 'Perlu akun aktif'; end if;
  select * into strict l from public.letter_drafts where id=letter for update;
  if l.version is distinct from expected or l.step=6 then raise exception 'Surat sudah berubah'; end if;
  required_duty:=l.step+1;
  if l.step=0 then
    perform public.require_package_admin();
  else
    perform 1 from public.package_officers where package_id=l.package_id and user_id=auth.uid() and duty=required_duty for share;
    if not found then raise exception 'Bukan penugasan Anda'; end if;
  end if;
  if decision is null or decision not in ('advance','revise') or remarks is null or length(remarks)>2000 then raise exception 'Tindakan tidak valid'; end if;
  if decision='revise' and (l.step=0 or trim(remarks)='') then raise exception 'Catatan revisi diperlukan'; end if;
  if decision='advance' and (trim(l.number)='' or (l.source_path is null and trim(l.body)='')) then raise exception 'Lengkapi nomor dan isi surat'; end if;
  if required_duty in (5,6) and decision='advance' and exists(select 1 from public.letter_events e where e.letter_id=letter and e.actor=auth.uid() and e.action='advance' and e.duty<>required_duty and e.id>coalesce((select max(r.id) from public.letter_events r where r.letter_id=letter and r.action='revise'),0)) then raise exception 'Persetujuan memerlukan pejabat yang berbeda'; end if;
  next_step:=case when decision='revise' then 0 else required_duty end;
  select email into strict actor_name from auth.users where id=auth.uid();
  insert into public.letter_events(letter_id,actor,actor_label,duty,action,note,snapshot)
    values(letter,auth.uid(),actor_name,required_duty,decision,trim(remarks),case when l.step=0 then to_jsonb(l) end);
  if next_step=6 then
    select jsonb_build_object(
      'package_code',p.code,'package_name',p.name,'template',l.template,'subject',l.subject,
      'number',l.number,'recipient',l.recipient,'body',l.body,
      'files',coalesce((select jsonb_agg(d.file_name order by array_position(l.attachments,d.id))
        from public.documents d where d.id=any(l.attachments)),'[]'::jsonb),
      'approvals',(select jsonb_agg(jsonb_build_object('duty',e.duty,'actor_label',e.actor_label,'occurred_at',e.occurred_at) order by e.id)
        from public.letter_events e where e.letter_id=l.id and e.duty in(5,6) and e.action='advance'
        and e.id>coalesce((select max(r.id) from public.letter_events r where r.letter_id=l.id and r.action='revise'),0))
    ) into strict frozen from public.work_packages p where p.id=l.package_id;
  end if;
  update public.letter_drafts set step=next_step,version=version+1,updated_at=now(),
    final_record=frozen,
    finalized_at=case when next_step=6 then now() end,
    verification=case when next_step=6 then gen_random_uuid() end where id=letter;
end $$;

-- Include returned drafts in the admin queue, without exposing drafts to reviewers.
create or replace view public.letter_inbox with (security_invoker=true) as
 select l.id,l.subject,l.step,l.updated_at from public.letter_drafts l
 where (l.step between 1 and 5 and exists(select 1 from public.package_officers o
   where o.package_id=l.package_id and o.user_id=auth.uid() and o.duty=l.step+1))
 or (l.step=0 and (select public.active_admin()) and exists(
   select 1 from public.letter_events e where e.letter_id=l.id and e.action='revise'));
commit;
