begin;
alter table public.letter_drafts add column source_path text, add column source_name text;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('letter-originals','letter-originals',false,10485760,array['application/pdf']);

create policy upload_letter_original on storage.objects for insert to authenticated
 with check(bucket_id='letter-originals' and public.active_employee() and (storage.foldername(name))[1]=auth.uid()::text);

create policy read_letter_original on storage.objects for select to authenticated using (
 bucket_id='letter-originals' and public.active_employee() and (
 (storage.foldername(name))[1]=auth.uid()::text or exists (
 select 1 from public.letter_drafts l where l.source_path=storage.objects.name)
 ));
create index letter_source_path on public.letter_drafts(source_path) where source_path is not null;

create function public.save_uploaded_letter(letter uuid,pkg uuid,expected integer,kind text,num text,title text,destination text,
 files uuid[],original_path text,original_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 if original_path is null or split_part(original_path,'/',1)<>auth.uid()::text
 or original_name is null or length(original_name) not between 1 and 255 or lower(right(original_name,4))<>'.pdf'
 or not exists(select 1 from storage.objects where bucket_id='letter-originals' and name=original_path)
 then raise exception 'Unggah berkas PDF surat terlebih dahulu.'; end if;
 if nullif(trim(num),'') is null then raise exception 'Isi nomor surat.'; end if;
 saved:=public.save_letter(letter,pkg,expected,kind,num,title,destination,'',files);
 update public.letter_drafts set source_path=original_path,source_name=original_name where id=saved;
 return saved;
end $$;
revoke all on function public.save_uploaded_letter(uuid,uuid,integer,text,text,text,text,uuid[],text,text) from public,anon;
grant execute on function public.save_uploaded_letter(uuid,uuid,integer,text,text,text,text,uuid[],text,text) to authenticated;
create or replace function public.act_on_letter(letter uuid, expected integer, decision text, remarks text)
returns void language plpgsql security definer set search_path='' as $$
declare l public.letter_drafts; required_duty integer; actor_name text; next_step integer; frozen jsonb;
begin
  perform 1 from public.memberships where id=auth.uid() and status='active' for share;
  if not found then raise exception 'Perlu akun aktif'; end if;
  select * into strict l from public.letter_drafts where id=letter for update;
  if l.version is distinct from expected or l.step=6 then raise exception 'Surat sudah berubah'; end if;
  required_duty:=l.step+1;
  perform 1 from public.package_officers where package_id=l.package_id and user_id=auth.uid() and duty=required_duty for share;
  if not found or (l.step=0 and l.created_by<>auth.uid()) then raise exception 'Bukan penugasan Anda'; end if;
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

revoke execute on function public.save_letter(uuid,uuid,integer,text,text,text,text,text,uuid[]) from authenticated;
commit;
