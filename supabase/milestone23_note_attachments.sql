-- MedTrack Milestone 23: private medication-note attachments.
-- Run after Milestone 20 (medication_notes) and Milestone 22 migrations.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medication-note-attachments',
  'medication-note-attachments',
  false,
  5242880,
  array['application/pdf','image/png','image/jpeg','text/plain']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf','image/png','image/jpeg','text/plain'];

create table if not exists public.medication_note_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 255),
  mime_type text not null check (mime_type in ('application/pdf','image/png','image/jpeg','text/plain')),
  file_size bigint not null check (file_size between 1 and 5242880),
  created_at timestamptz not null default now(),
  constraint medication_note_attachments_path_owner
    check (storage_path like user_id::text || '/' || medication_id::text || '/%')
);

create index if not exists medication_note_attachments_owner_medication_idx
  on public.medication_note_attachments(user_id, medication_id, created_at desc);

alter table public.medication_note_attachments enable row level security;
revoke all on public.medication_note_attachments from anon;
grant select, insert, delete on public.medication_note_attachments to authenticated;

drop policy if exists "Users read their own note attachments" on public.medication_note_attachments;
create policy "Users read their own note attachments"
on public.medication_note_attachments for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own note attachments" on public.medication_note_attachments;
create policy "Users add their own note attachments"
on public.medication_note_attachments for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.medications m
    where m.id = medication_id and m.user_id = (select auth.uid())
  )
  and storage_path like (select auth.uid())::text || '/' || medication_id::text || '/%'
);

drop policy if exists "Users delete their own note attachments" on public.medication_note_attachments;
create policy "Users delete their own note attachments"
on public.medication_note_attachments for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users upload their own private note files" on storage.objects;
create policy "Users upload their own private note files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'medication-note-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users read their own private note files" on storage.objects;
create policy "Users read their own private note files"
on storage.objects for select to authenticated
using (
  bucket_id = 'medication-note-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Users delete their own private note files" on storage.objects;
create policy "Users delete their own private note files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'medication-note-attachments'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
