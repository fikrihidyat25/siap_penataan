begin;

-- stage records the original entry menu. Budget classification applies to the
-- package itself. Existing unclassified packages retain their original data.
alter table public.work_packages
  drop constraint work_packages_check,
  drop constraint work_packages_check1,
  add constraint work_packages_budget_source_check
    check (budget_source is not null and budget_source in ('APBD','APBD-P')) not valid,
  add constraint work_packages_change_kind_check
    check (change_kind is null or (
      budget_source is not distinct from 'APBD-P' and change_kind in ('Paket baru','Perubahan')
    ));

create index work_packages_list_order on public.work_packages(created_at desc, id);
create index work_packages_budget_list on public.work_packages(budget_source, created_at desc, id);

commit;
