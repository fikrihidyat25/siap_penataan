begin;

-- Instalasi yang melewatkan migrasi lintas tahap masih membatasi APBD-P
-- pada paket dengan stage Pelaksanaan. stage menyimpan asal pembuatan paket.
alter table public.work_packages
  drop constraint if exists work_packages_check,
  drop constraint if exists work_packages_check1,
  drop constraint if exists work_packages_budget_source_check,
  drop constraint if exists work_packages_change_kind_check,
  add constraint work_packages_budget_source_check
    check (budget_source is not null and budget_source in ('APBD','APBD-P')) not valid,
  add constraint work_packages_change_kind_check
    check (change_kind is null or
      (budget_source is not distinct from 'APBD-P' and change_kind in ('Paket baru','Perubahan')));

create index if not exists work_packages_list_order on public.work_packages(created_at desc,id);
create index if not exists work_packages_budget_list on public.work_packages(budget_source,created_at desc,id);
commit;
