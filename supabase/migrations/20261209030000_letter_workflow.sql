begin;

create table public.package_officers (
  package_id uuid references public.work_packages not null,
  user_id uuid references public.memberships not null,
  duty smallint not null check (duty between 1 and 6),
  primary key(package_id,user_id)
);
alter table public.package_officers enable row level security;
revoke all on public.package_officers from public, anon, authenticated;
grant select on public.package_officers to authenticated;
create policy read_assignment on public.package_officers for select to authenticated using (
  public.active_employee() and (user_id=auth.uid() or exists
  (select 1 from public.memberships where id=auth.uid() and role='admin'))
);
create function public.assign_letter_duty(pkg uuid, member uuid, new_duty integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.memberships where id=auth.uid() and role='admin' and status='active' for share;
  if not found then raise exception 'Perlu admin aktif'; end if;
  if new_duty=0 then
    delete from public.package_officers where package_id=pkg and user_id=member;
  else
    perform 1 from public.memberships where id=member and status='active' for share;
    if not found then raise exception 'Pilih akun aktif'; end if;
    insert into public.package_officers values(pkg,member,new_duty)
      on conflict(package_id,user_id) do update set duty=excluded.duty;
  end if;
  insert into public.access_events(actor,subject,action) values(auth.uid(),pkg,'assign:'||member||':'||new_duty);
end $$;

alter table public.letter_drafts
  add column step smallint not null default 0 check(step between 0 and 6),
  add column version integer not null default 0,
  add column template text not null default 'Surat umum' check(template in ('Surat umum','Laporan progres','Pengajuan pencairan')),
  add column attachments uuid[] not null default '{}',
  add column verification uuid unique,
  add column finalized_at timestamptz,
  add column final_record jsonb,
  add column updated_at timestamptz not null default now();
create index letters_package_updated on public.letter_drafts(package_id,updated_at desc,id);
create table public.letter_events (
  id bigint generated always as identity primary key,
  letter_id uuid not null references public.letter_drafts,
  actor uuid not null references auth.users,
  actor_label text not null,
  duty smallint not null,
  action text not null,
  note text not null,
  snapshot jsonb,
  occurred_at timestamptz not null default now()
);
create index letter_events_letter on public.letter_events(letter_id,id);
alter table public.letter_events enable row level security;
revoke all on public.letter_events from public,anon,authenticated;
grant select on public.letter_events to authenticated;
create policy read_letter_events on public.letter_events for select to authenticated using (
  exists(select 1 from public.letter_drafts l where l.id=letter_id)
);
create policy read_submitted_letters on public.letter_drafts for select to authenticated using (
  public.active_employee() and step>0 and exists(select 1 from public.package_officers o
    where o.package_id=letter_drafts.package_id and o.user_id=auth.uid())
);
revoke insert(package_id,number,subject,recipient,body),update(package_id,number,subject,recipient,body)
  on public.letter_drafts from authenticated;

create function public.save_letter(letter uuid, pkg uuid, expected integer, kind text, num text, title text, destination text, content text, files uuid[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not public.active_employee() then raise exception 'Perlu akun aktif'; end if;
  if files is null or cardinality(files)>100 or cardinality(files)<>(select count(*) from public.documents d join public.document_folders f on f.id=d.folder_id
    where f.package_id=pkg and d.id=any(files) and d.is_shared and d.status='active') then raise exception 'Lampiran harus berupa dokumen aktif bersama dalam paket'; end if;
  if letter is null then
    insert into public.letter_drafts(package_id,template,number,subject,recipient,body,attachments)
      values(pkg,kind,trim(num),trim(title),trim(destination),content,files) returning id into result;
  else
    update public.letter_drafts set template=kind,number=trim(num),subject=trim(title),recipient=trim(destination),
      body=content,attachments=files,version=version+1,updated_at=now()
      where id=letter and package_id=pkg and created_by=auth.uid() and step=0 and version=expected returning id into result;
    if result is null then raise exception 'Draf berubah atau tidak dapat diedit'; end if;
  end if;
  return result;
end $$;

-- Step 0 is an editable draft. After duty N acts, step N is stored.
create function public.act_on_letter(letter uuid, expected integer, decision text, remarks text)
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
  if decision='advance' and (trim(l.number)='' or trim(l.body)='') then raise exception 'Lengkapi nomor dan isi surat'; end if;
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

create function public.verify_letter(token uuid) returns table(number text,subject text,package_code text,finalized_at timestamptz)
language sql stable security definer set search_path='' as $$
  select l.number,l.subject,l.final_record->>'package_code',l.finalized_at from public.letter_drafts l
  where public.active_employee() and l.step=6 and l.verification=token
$$;
create function public.link_letter_package(letter uuid,pkg uuid,expected integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.active_employee() then raise exception 'Perlu akun aktif'; end if;
  update public.letter_drafts l set package_id=pkg,version=version+1,updated_at=now()
  where id=letter and created_by=auth.uid() and version=expected and step=0 and cardinality(attachments)=0
    and not exists(select from public.letter_events where letter_id=l.id);
  if not found then raise exception 'Gunakan draf sendiri tanpa lampiran yang belum pernah diajukan.'; end if;
  insert into public.access_events(actor,subject,action) values(auth.uid(),letter,'link_package:'||pkg);
end $$;
revoke all on function public.link_letter_package(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.link_letter_package(uuid,uuid,integer) to authenticated;
revoke all on function public.assign_letter_duty(uuid,uuid,integer),public.save_letter(uuid,uuid,integer,text,text,text,text,text,uuid[]),public.act_on_letter(uuid,integer,text,text),public.verify_letter(uuid) from public,anon,authenticated;
grant execute on function public.assign_letter_duty(uuid,uuid,integer),public.save_letter(uuid,uuid,integer,text,text,text,text,text,uuid[]),public.act_on_letter(uuid,integer,text,text),public.verify_letter(uuid) to authenticated;
alter table public.work_packages add column change_kind text check(change_kind is null or (change_kind in ('Paket baru','Perubahan') and stage='Pelaksanaan' and budget_source='APBD-P'));
grant insert(change_kind) on public.work_packages to authenticated;
create view public.package_summary with (security_invoker=true) as
  select p.*, coalesce(f.file_count,0) as file_count, coalesce(f.filled,0) as filled,
    coalesce(f.folder_names,'{}'::text[]) as folder_names,
    (select count(*) from public.letter_drafts l where l.package_id=p.id) as letter_count,
    (select l.step from public.letter_drafts l where l.package_id=p.id and l.template='Pengajuan pencairan'
      order by l.updated_at desc,l.id limit 1) as disbursement_step
  from public.work_packages p left join lateral (
    select count(d.id) as file_count, count(distinct d.folder_id) as filled,array_agg(distinct df.name) as folder_names
    from public.document_folders df join public.documents d on d.folder_id=df.id and d.status='active'
    where df.package_id=p.id
  ) f on true;
revoke all on public.package_summary from public,anon,authenticated;
grant select on public.package_summary to authenticated;
create view public.letter_inbox with (security_invoker=true) as
  select l.id,l.subject,l.step,l.updated_at from public.letter_drafts l join public.package_officers o
    on o.package_id=l.package_id and o.user_id=auth.uid() and o.duty=l.step+1
    where l.step>0 and l.step<6;
revoke all on public.letter_inbox from public,anon,authenticated;
grant select on public.letter_inbox to authenticated;
create view public.work_activity with (security_invoker=true) as
  select 'surat-'||e.id as event_key,l.subject as title,'/surat/'||l.id as href,e.action,e.duty,e.occurred_at
  from public.letter_events e join public.letter_drafts l on l.id=e.letter_id
  union all
  select 'paket-'||p.id,p.name,'/paket/'||p.id,'create_package',null,p.created_at from public.work_packages p
  union all
  select 'dokumen-'||d.id,d.title,case when f.package_id is not null then '/paket/'||f.package_id
    when d.status='archived' then '/arsip' else '/dokumen' end,'upload',null,d.created_at
  from public.documents d left join public.document_folders f on f.id=d.folder_id;
revoke all on public.work_activity from public,anon,authenticated;
grant select on public.work_activity to authenticated;
commit;
