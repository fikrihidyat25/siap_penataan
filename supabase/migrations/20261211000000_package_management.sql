begin;
create function public.require_package_admin() returns void language plpgsql set search_path='' as $$
begin
 perform 1 from public.memberships where id=auth.uid() and role='admin' and status='active' for share;
 if not found then raise insufficient_privilege; end if;
end $$;
revoke all on function public.require_package_admin() from public,anon,authenticated;

create function public.promote_employee(employee_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.require_package_admin();
 update public.memberships set role='admin' where id=employee_id and status='active' and role='employee';
 if not found then raise invalid_parameter_value; end if;
end $$;

create function public.save_work_package(pkg uuid, details jsonb, previous jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.work_packages; saved uuid;
begin
 select * into p from jsonb_populate_record(null::public.work_packages,details);
 if pkg is null then
   perform 1 from public.memberships where id=auth.uid() and status='active' for share;
   if not found then raise insufficient_privilege; end if;
   insert into public.work_packages(name,code,status,fiscal_year,description,stage,budget_source,change_kind)
     values(p.name,p.code,p.status,p.fiscal_year,p.description,'Perencanaan',p.budget_source,p.change_kind) returning id into saved;
 else
   perform public.require_package_admin();
   update public.work_packages w set name=p.name,code=p.code,status=p.status,fiscal_year=p.fiscal_year,
     description=p.description,budget_source=p.budget_source,change_kind=p.change_kind
     where w.id=pkg and to_jsonb(w) @> previous returning id into saved;
   if not found then raise serialization_failure; end if;
   insert into public.access_events(actor,subject,action) values(auth.uid(),pkg,'edit_package');
 end if;
 return saved;
end $$;

create function public.delete_work_package(pkg uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.require_package_admin();
 perform 1 from public.work_packages where id=pkg for update;
 if not found then raise no_data_found; end if;
 -- Existing foreign keys protect both archived documents and correspondence.
 delete from public.document_folders where package_id=pkg;
 delete from public.package_officers where package_id=pkg;
 delete from public.work_packages where id=pkg;
 insert into public.access_events(actor,subject,action) values(auth.uid(),pkg,'delete_package');
end $$;
revoke all on function public.promote_employee(uuid), public.save_work_package(uuid,jsonb,jsonb), public.delete_work_package(uuid) from public,anon;
grant execute on function public.promote_employee(uuid), public.save_work_package(uuid,jsonb,jsonb), public.delete_work_package(uuid) to authenticated;
commit;
