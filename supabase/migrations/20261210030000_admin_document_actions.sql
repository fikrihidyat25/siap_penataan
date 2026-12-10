begin;

-- A shared document becomes private while Storage removes its object.
-- Remember the requester so the same active admin can finish after a retry.
alter table public.documents
  add column delete_requested_by uuid references auth.users(id) on delete set null,
  add constraint deletion_request_requires_pending check (delete_pending or delete_requested_by is null);

create policy read_own_admin_deletions on public.documents for select to authenticated
  using (delete_pending and delete_requested_by = (select auth.uid()) and exists (
    select 1 from public.memberships m
    where m.id = (select auth.uid()) and m.role = 'admin' and m.status = 'active'
  ));

-- Both Storage policies query documents under the caller's document RLS.
create policy read_requested_deletion on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (
    select 1 from public.documents d where d.file_path = storage.objects.name
      and d.delete_pending and d.delete_requested_by = (select auth.uid())
  ));

alter policy remove_pending_document on storage.objects
  using (bucket_id = 'documents' and exists (
    select 1 from public.documents d where d.file_path = storage.objects.name
      and d.delete_pending and (d.created_by = (select auth.uid()) or d.delete_requested_by = (select auth.uid()))
  ));

-- Internal to the two RPCs. Lock the membership as well as the document so
-- a concurrent role or document change cannot invalidate the permission check.
create function public.lock_document_for_management(document_id uuid) returns public.documents
language plpgsql set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  actor_role text;
  doc public.documents;
begin
  select m.role into actor_role from public.memberships m
    where m.id = actor_id and m.status = 'active' for share;
  if not found then raise insufficient_privilege; end if;

  select d.* into doc from public.documents d where d.id = document_id
    and (d.created_by = actor_id or (actor_role = 'admin' and
      (d.is_shared or (d.delete_pending and d.delete_requested_by = actor_id))))
    for update;
  return doc;
end $$;
revoke all on function public.lock_document_for_management(uuid) from public, anon, authenticated;

create or replace function public.edit_document_details(
  document_id uuid, original_title text, original_description text, new_title text, new_description text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  doc public.documents := public.lock_document_for_management(document_id);
  title_value text := btrim(new_title);
  description_value text := nullif(btrim(new_description), '');
begin
  if doc.id is null then raise insufficient_privilege; end if;
  if doc.delete_pending or doc.title is distinct from original_title
      or doc.description is distinct from original_description then raise serialization_failure; end if;
  if title_value is null or length(title_value) not between 1 and 200
      or length(description_value) > 1000 then raise invalid_parameter_value; end if;
  if doc.title = title_value and doc.description is not distinct from description_value then return; end if;
  update public.documents set title = title_value, description = description_value where id = document_id;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'edit_document');
end $$;

create or replace function public.request_document_deletion(document_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare doc public.documents := public.lock_document_for_management(document_id);
begin
  if doc.id is null then
    if exists(select 1 from public.access_events where actor = auth.uid()
        and subject = document_id and action in ('request_delete_document','delete_document'))
      and not exists(select 1 from public.documents where id = document_id) then return null; end if;
    raise insufficient_privilege;
  end if;
  if exists(select 1 from public.letter_drafts where attachments @> array[document_id])
    or exists(select 1 from public.letter_events where snapshot is not null
      and (snapshot -> 'attachments') ? document_id::text) then
    raise exception 'Dokumen digunakan dalam surat.' using errcode = '23503';
  end if;
  if exists(select 1 from storage.objects where bucket_id = 'documents' and name = doc.file_path) then
    if not doc.delete_pending then
      update public.documents set delete_pending = true, is_shared = false, delete_requested_by = auth.uid()
        where id = document_id;
      insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'request_delete_document');
    end if;
    return doc.file_path;
  end if;
  delete from public.documents where id = document_id;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'delete_document');
  return null;
end $$;

commit;
