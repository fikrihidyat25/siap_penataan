begin;

alter table public.documents
  add column delete_pending boolean not null default false,
  add constraint pending_document_is_private check (not delete_pending or not is_shared);

create policy new_document_not_pending on public.documents
  as restrictive for insert to authenticated with check (not delete_pending);

-- Storage removes the object through its API. Keep the owner's row available
-- for a retry until the Storage catalog confirms removal.
create policy remove_pending_document on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and public.active_employee() and exists (
    select 1 from public.documents d where d.file_path = storage.objects.name
      and d.created_by = auth.uid() and d.delete_pending
  ));

create function public.edit_document_details(
  document_id uuid, original_title text, original_description text, new_title text, new_description text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  doc public.documents;
  title_value text := btrim(new_title);
  description_value text := nullif(btrim(new_description), '');
begin
  perform 1 from public.memberships where id = auth.uid() and status = 'active' for share;
  if not found then raise insufficient_privilege; end if;
  select * into doc from public.documents
    where id = document_id and created_by = auth.uid() for update;
  if not found then raise insufficient_privilege; end if;
  if doc.delete_pending or doc.title is distinct from original_title
      or doc.description is distinct from original_description then raise serialization_failure; end if;
  if title_value is null or length(title_value) not between 1 and 200
      or length(description_value) > 1000 then raise invalid_parameter_value; end if;
  if doc.title = title_value and doc.description is not distinct from description_value then return; end if;
  update public.documents set title = title_value, description = description_value where id = document_id;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'edit_document');
end $$;

-- Serialize attachment writes with deletion. A save that waited for deletion
-- must recheck the row before it can attach the document.
create function public.lock_letter_attachments() returns trigger
language plpgsql security definer set search_path = '' as $$
declare locked_count integer;
begin
  perform d.id from public.documents d where d.id = any(new.attachments) and not d.delete_pending
    order by d.id for share;
  get diagnostics locked_count = row_count;
  if locked_count <> cardinality(new.attachments) then
    raise exception 'Lampiran sudah berubah. Pilih kembali berkas.' using errcode = '23503';
  end if;
  return new;
end $$;
revoke all on function public.lock_letter_attachments() from public,anon,authenticated;
create trigger lock_letter_attachments before insert or update of attachments on public.letter_drafts
  for each row execute function public.lock_letter_attachments();

create index letter_attachment_ids on public.letter_drafts using gin (attachments);
create index letter_event_attachment_ids on public.letter_events using gin ((snapshot -> 'attachments'))
  where snapshot is not null;

create function public.request_document_deletion(document_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare doc public.documents;
begin
  perform 1 from public.memberships where id = auth.uid() and status = 'active' for share;
  if not found then raise insufficient_privilege; end if;
  select * into doc from public.documents
    where id = document_id and created_by = auth.uid() for update;
  if not found then
    if exists(select 1 from public.access_events where actor = auth.uid()
        and subject = document_id and action = 'delete_document') then return null; end if;
    raise insufficient_privilege;
  end if;
  if exists(select 1 from public.letter_drafts where attachments @> array[document_id])
    or exists(select 1 from public.letter_events where snapshot is not null
      and (snapshot -> 'attachments') ? document_id::text) then
    raise exception 'Dokumen digunakan dalam surat.' using errcode = '23503';
  end if;
  if exists(select 1 from storage.objects where bucket_id = 'documents' and name = doc.file_path) then
    if not doc.delete_pending then
      update public.documents set delete_pending = true, is_shared = false where id = document_id;
      insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'request_delete_document');
    end if;
    return doc.file_path;
  end if;
  delete from public.documents where id = document_id;
  insert into public.access_events(actor,subject,action) values(auth.uid(),document_id,'delete_document');
  return null;
end $$;

revoke all on function public.edit_document_details(uuid,text,text,text,text),
  public.request_document_deletion(uuid) from public,anon;
grant execute on function public.edit_document_details(uuid,text,text,text,text),
  public.request_document_deletion(uuid) to authenticated;

commit;
