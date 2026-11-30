-- ============================================================
-- STORAGE SETUP — PDF bucket for lesson notes
-- Run this in Supabase SQL Editor AFTER running setup.sql.
--
-- Creates a public "lesson-pdfs" bucket and lets:
--   • anyone (anon + authenticated) READ files
--   • only admins upload/update/delete
-- ============================================================

-- 1. Create the bucket (public = anyone can read via public URL)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lesson-pdfs',
  'lesson-pdfs',
  true,
  10485760,                            -- 10 MB per file
  array['application/pdf']::text[]     -- only PDFs
)
on conflict (id) do nothing;

-- 2. Drop any previous versions of the policies so re-running is safe
drop policy if exists "Lesson PDFs: public read" on storage.objects;
drop policy if exists "Lesson PDFs: admin write" on storage.objects;

-- 3. SELECT: anyone (anon or logged in) may READ files in this bucket
create policy "Lesson PDFs: public read" on storage.objects
  for select using (bucket_id = 'lesson-pdfs');

-- 4. INSERT/UPDATE/DELETE: only logged-in admins may WRITE
create policy "Lesson PDFs: admin write" on storage.objects
  for all
  using (
    bucket_id = 'lesson-pdfs'
    and (select role from public.profiles where id = auth.uid()) = 'admin'
  )
  with check (
    bucket_id = 'lesson-pdfs'
    and (select role from public.profiles where id = auth.uid()) = 'admin'
  );
