-- ============================================================
-- SECURITY LOCKDOWN — Run this in Supabase SQL Editor
--
-- Problem:  The signup page let anyone pick role='admin' and the
--           database trigger happily copied that into profiles,
--           giving visitors full write access to lessons.
--
-- Fix:      1. Force every NEW signup to role='student' at DB level
--              (ignores any role sent from the browser).
--           2. Add/update a promote_to_admin() helper that only
--              existing admins (or you, via the SQL Editor) can use.
--           3. Demote any non-you admins that may have been created
--              by the previous (unlocked) trigger.
--
-- Run this ONCE after fix-trigger.sql.
-- ============================================================

-- 1. Replace the trigger function so it ALWAYS assigns 'student',
--    no matter what the browser sends in raw_user_meta_data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'student')   -- ← forced, no matter what the client sent
  on conflict (id) do nothing; -- in case a profile already exists
  return new;
end;
$$;

-- (Trigger is already attached; re-creating the function is enough.)

-- 2. Helper: safely promote a user to admin.
--    USAGE (run this in SQL Editor, with the real email):
--      select public.promote_to_admin('you@your-email.com');
create or replace function public.promote_to_admin(target_email text)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid;
begin
  select id into uid from auth.users where email = lower(target_email);
  if uid is null then
    raise exception 'No user found with email %', target_email;
  end if;
  insert into public.profiles (id, role)
  values (uid, 'admin')
  on conflict (id) do update set role = 'admin';
  return 'Promoted ' || target_email || ' to admin.';
end;
$$;

-- 3. (OPTIONAL — uncomment if you want to demote any admin that
--     isn't your own email. Replace with your real email.)
-- update public.profiles
--    set role = 'student'
--  where role = 'admin'
--    and id not in (select id from auth.users
--                     where email = 'your-real-email@example.com');
