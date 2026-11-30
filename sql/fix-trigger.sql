-- ============================================================
-- FIX SCRIPT — Run this in Supabase SQL Editor
--
-- What was wrong: The original setup.sql had a typo in the
-- handle_new_user() function (missing "end; $$;" after return new),
-- which meant the trigger body was incomplete. As a result, users
-- were being created in auth.users but no row was ever inserted
-- into public.profiles.
--
-- This script:
--   1. Drops the broken trigger/function.
--   2. Recreates the function CORRECTLY.
--   3. Re-attaches the trigger.
--   4. Backfills profile rows for any users who already signed up
--      (they default to 'student' since we didn't capture their role).
-- ============================================================

-- 1. Drop the broken pieces (safely, if they exist)
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- 2. Recreate the function PROPERLY
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'role', 'student'));
  return new;
end;
$$;

-- 3. Re-attach the trigger
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Backfill profiles for anyone who already signed up while the
--    trigger was broken (they get 'student' by default; you can
--    always promote yourself to 'admin' afterward via Table Editor).
insert into public.profiles (id, role)
select id, coalesce(raw_user_meta_data->>'role', 'student')
from auth.users
where id not in (select id from public.profiles)
on conflict (id) do nothing;
