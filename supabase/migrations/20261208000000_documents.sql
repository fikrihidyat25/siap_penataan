-- Apply in the Supabase SQL Editor for the MVP project.
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text,
  file_name text not null check (char_length(file_name) between 1 and 255),
  file_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint archive_time_matches_status check (
    (status = 'active' and archived_at is null)
    or (status = 'archived' and archived_at is not null)
  ),
  constraint file_path_matches_owner check (split_part(file_path, '/', 1) = created_by::text)
);

create index if not exists documents_status_created_at_idx
  on public.documents (status, created_at desc);
create index if not exists documents_created_by_idx
  on public.documents (created_by);

alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select, insert on public.documents to authenticated;
grant update (status, archived_at) on public.documents to authenticated;

create policy "Users can read their own documents"
  on public.documents for select to authenticated
  using (created_by = auth.uid());
create policy "Users can add their own active documents"
  on public.documents for insert to authenticated
  with check (created_by = auth.uid() and status = 'active' and archived_at is null);
create policy "Owners can archive active documents"
  on public.documents for update to authenticated
  using (created_by = auth.uid() and status = 'active')
  with check (created_by = auth.uid() and status = 'archived' and archived_at is not null);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents', 'documents', false, 10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png', 'image/jpeg'
  ]
)
on conflict (id) do nothing;

create policy "Users can download their own documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "Users can upload to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
create policy "Users can clean up their own uploads"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
