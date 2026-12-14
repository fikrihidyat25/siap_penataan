begin;

-- Remove workspace membership only. Auth identities own files and approval history.
create function public.remove_employee(employee_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare released integer;
begin
  perform public.require_package_admin();
  perform 1 from public.memberships
    where id = employee_id and id <> auth.uid() and role = 'employee'
    for update;
  if not found then
    raise exception 'Pengguna bukan pegawai atau sudah dihapus.' using errcode='P0002';
  end if;

  with removed as (
    delete from public.package_officers where user_id = employee_id
    returning package_id, duty
  )
  insert into public.access_events(actor,subject,action)
    select auth.uid(),package_id,'remove_duty:' || employee_id || ':' || duty from removed;
  get diagnostics released = row_count;

  delete from public.memberships where id = employee_id;
  insert into public.access_events(actor,subject,action)
    values(auth.uid(),employee_id,'remove_employee');
  return released;
end $$;

revoke all on function public.remove_employee(uuid) from public, anon, authenticated;
grant execute on function public.remove_employee(uuid) to authenticated;
commit;
