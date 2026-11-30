-- ============================================================
-- RUN THIS ONCE to make yourself admin.
-- Replace the email below with YOUR email address, then paste
-- the whole thing into the Supabase SQL Editor and click Run.
-- ============================================================

-- If you ran lockdown-admin.sql first, this function already exists.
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

-- ↓↓↓ EDIT THE EMAIL HERE TO YOURS ↓↓↓
select public.promote_to_admin('your-email@example.com');
