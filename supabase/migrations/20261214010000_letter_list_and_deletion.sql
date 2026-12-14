begin;

-- Keep a private copy and the original PDF. Package attachments are independent.
create table public.deleted_letter_drafts (
  id uuid primary key,
  deleted_at timestamptz not null default now(),
  deleted_by uuid not null,
  snapshot jsonb not null
);
alter table public.deleted_letter_drafts enable row level security;
revoke all on public.deleted_letter_drafts from public, anon, authenticated;

create function public.delete_letter_draft(letter uuid, expected integer)
returns void language plpgsql security definer set search_path='' as $$
declare draft public.letter_drafts;
begin
  perform public.require_package_admin();
  select * into draft from public.letter_drafts where id=letter for update;
  if not found or draft.version is distinct from expected or draft.step <> 0
     or exists(select 1 from public.letter_events where letter_id=letter) then
    raise exception 'Draf berubah, sudah dihapus, atau pernah diajukan.' using errcode='P0002';
  end if;

  insert into public.deleted_letter_drafts(id,deleted_by,snapshot)
    values(letter,auth.uid(),to_jsonb(draft));
  delete from public.letter_drafts where id=letter;
  insert into public.access_events(actor,subject,action)
    values(auth.uid(),letter,'delete_letter_draft');
end $$;
revoke all on function public.delete_letter_draft(uuid,integer) from public, anon, authenticated;
grant execute on function public.delete_letter_draft(uuid,integer) to authenticated;

create view public.letter_list with (security_invoker=true) as
  select l.id,l.package_id,l.number,l.subject,l.recipient,l.step,l.updated_at,l.version,
    l.step=0 and exists(select 1 from public.letter_events e where e.letter_id=l.id) as returned,
    exists(select 1 from public.letter_inbox i where i.id=l.id) as in_inbox
  from public.letter_drafts l;
revoke all on public.letter_list from public, anon, authenticated;
grant select on public.letter_list to authenticated;
commit;
