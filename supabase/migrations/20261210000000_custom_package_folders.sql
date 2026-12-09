begin;

alter table public.document_folders
  drop constraint document_folders_position_check,
  add constraint document_folders_position_check check (position >= 1);

create unique index document_folders_package_name_ci
  on public.document_folders (package_id, lower(name));

create function public.add_package_folder(pkg uuid, folder_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  clean_name text := trim(regexp_replace(folder_name, '[[:space:]]+', ' ', 'g'));
  folder_id uuid;
begin
  perform 1 from public.memberships where id = auth.uid() and status = 'active' for share;
  if not found then
    raise exception 'Akun aktif diperlukan' using errcode = '42501';
  end if;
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
revoke all on function public.add_package_folder(uuid,text) from public, anon, authenticated;
grant execute on function public.add_package_folder(uuid,text) to authenticated;

-- All active documents count toward the package total. Planning completeness
-- measures only the seven standard folders created with each package.
create or replace view public.package_summary with (security_invoker=true) as
  select p.*, coalesce(f.file_count,0) as file_count, coalesce(f.filled,0) as filled,
    coalesce(f.folder_names,'{}'::text[]) as folder_names,
    (select count(*) from public.letter_drafts l where l.package_id=p.id) as letter_count,
    (select l.step from public.letter_drafts l where l.package_id=p.id and l.template='Pengajuan pencairan'
      order by l.updated_at desc,l.id limit 1) as disbursement_step
  from public.work_packages p left join lateral (
    select count(d.id) as file_count,
      count(distinct df.id) filter (where df.position <= 7) as filled,
      array_agg(distinct df.name) filter (where df.position <= 7) as folder_names
    from public.document_folders df join public.documents d on d.folder_id=df.id and d.status='active'
    where df.package_id=p.id
  ) f on true;
commit;
