# Turning on the backend (Supabase) — Phase 4

The site works **without any setup** (it falls back to the local
`data/lessons.json`). Follow these steps only when you want real
login, role-gated admin, and a database-backed lesson list.

## 1. Create a free Supabase project
- Go to https://supabase.com and create a project.
- This is *your* account/project — the code can't create one for you.

## 2. Create the database
- In your project, open **SQL Editor → New query**.
- Paste the entire contents of `sql/setup.sql` and click **Run**.
- Then paste the entire contents of `sql/fix-trigger.sql` and click **Run**
  (this fixes a typo in the trigger function and backfills any existing users).
- Then paste `sql/lockdown-admin.sql` and click **Run**
  (this prevents visitors from signing themselves up as admins).

These scripts create:
- `profiles` (user → role) with RLS,
- `lessons` (the lesson content) with RLS and all 7 seed lessons,
- a **signup trigger** that automatically creates a profile row (always as
  `student`) for every new user,
- a `promote_to_admin(email)` SQL helper for granting admin rights.

## 3. Configure Auth (local development)
- Go to **Authentication → Providers → Email** and turn **"Confirm email"** OFF
  while you're developing locally (you can turn it back on before deploying).
- Go to **Authentication → URL Configuration**:
  - Set **Site URL** to `http://localhost:8000`
  - Add `http://localhost:8000/**` to **Redirect URLs**
- Click Save.

## 4. (Optional) PDF storage
- Open **Storage → New bucket**, name it `lesson-pdfs`, and make it **public**.
- Upload your PDFs and set each lesson's `pdf_path` (e.g. `pdfs/intro.pdf`)
  in the `lessons` table so the lesson page can link to it.

## 5. Connect the keys
- Open **Project Settings → API**.
- Copy **Project URL** and the **anon public** key.
- Paste them into `js/config.js`.
- The anon key is safe to ship in frontend code — **RLS is what protects
  your data**, not secrecy of the key.

## 6. Run it
```bash
cd visuallearn-csharp
python3 -m http.server 8000
# open http://localhost:8000/
```
(If you double-click the HTML files instead of using a server, Supabase calls
will be blocked by the browser. Always use the local server.)

## 7. Make yourself admin
- Open **http://localhost:8000/signup.html** and create an account with your
  own email. Everyone who signs up this way is a **student** (the signup page
  doesn't even offer an admin option, and the database ignores the role even
  if someone tampers with the HTML).
- Back in Supabase **SQL Editor → New query**, paste and run:
  ```sql
  select public.promote_to_admin('your-email@example.com');
  ```
  (A ready-to-edit version of this is saved in `sql/promote-me.sql`.)
- Log out and back in (or just go to login.html and sign in). You'll be sent
  to the admin dashboard where you can add/edit/delete lessons.

### Making someone else an admin later
You can run the same `select public.promote_to_admin('their-email@school.edu');`
command at any time. Never give the role out from the signup page.

## How the security works (important)
- **Client redirect** (admin page bounces non-admins to login) is just UX.
- The real protection is **RLS** in `sql/setup.sql`:
  - `lessons`: anyone can **read**; only `profiles.role = 'admin'` can
    **insert/update/delete**.
  - `profiles`: a user can only see/edit **their own** row.
  - The signup **trigger always sets role = 'student'** — the browser cannot
    choose its role. Admin rights are only granted via a SQL function you run
    yourself.
  This means a student literally *cannot* write to your lessons through the
  API, even if they open the browser console and start sending raw requests.
