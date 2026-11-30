# VisualLearn C# — Project README (for Cursor)

## Who I am / what I already know
I'm a computer engineering student. I know **HTML and CSS solidly**, and **a little JavaScript** (basic DOM, not comfortable yet with async code, fetch, or working with external APIs/backends). I do not know React, Vue, or any frontend framework, and I don't want one used here — keep this vanilla.

**When writing code for me: prefer plain, readable JS over clever one-liners. Add short comments explaining anything beyond basic DOM manipulation (fetch calls, async/await, array methods like `.reduce`, regex, etc.) so I can actually learn from it, not just paste it in.**

## What this project is
A W3Schools/TutorialsPoint-style learning platform for a C# / Visual Programming course ("VisualLearn C#"), built from a Figma design. It has student-facing pages and an admin dashboard for managing lesson content.

Figma source: https://www.figma.com/design/ZbAUSdhsiqvQxCOiTjGL2u/Untitled

## Pages (from the Figma file — build to match exactly: spacing, colors, typography, layout)
1. **Home** (`index.html`) — hero section + bento-style featured lessons grid
2. **Lesson** (`lesson.html`) — breadcrumb, title, text explanation, "Key Concepts" sidebar card, downloadable PDF card, syntax-highlighted code block, practice exercise card, quiz card, prev/next navigation. Must be **data-driven**: one template, content loaded based on a lesson ID in the URL — not a separate hardcoded HTML file per lesson.
3. **Notes / Resources** (`notes.html`) — sidebar grouped by "Fundamentals" / "Advanced", grid of weekly resource cards
4. **Login** (`login.html`) — split screen, role toggle (student/admin), email/password form, "remember me," social login buttons (Google + one more)
5. **Admin Dashboard** (`admin.html`) — analytics cards, tabbed lesson management, CRUD cards (edit/delete), pagination. **Must be gated so only logged-in admins can access it.**

## Tech stack (do not deviate without asking me)
- **Frontend:** plain HTML + CSS + vanilla JavaScript. No frameworks, no build tools, no npm bundler unless I explicitly ask for one later.
- **Backend / Auth / DB:** **Supabase** (I already use it on another project, so reuse the same account/patterns). Use it for:
  - Authentication (email/password, with a `role` field: `student` or `admin`)
  - A `lessons` table for all lesson content
  - Supabase Storage for PDF resources
  - Row Level Security (RLS) so students can't write to the `lessons` table via the API
- **Hosting:** static hosting (Vercel or Netlify) — the "backend" is just Supabase's API called from client-side JS, no server to run.
- **Optional library:** Prism.js (via CDN script tag) for code block syntax highlighting — no build step required.

## Build order — follow these phases in sequence, don't skip ahead
1. **Phase 1 — Static HTML/CSS.** All 5 pages built with hardcoded placeholder content, fully responsive, matching the Figma design's spacing/colors/fonts. No JS yet beyond what's trivial.
2. **Phase 2 — JS interactivity, still no backend.** Search filtering, tab switching (Admin), mobile nav toggle, active-link highlighting in the sidebar.
3. **Phase 3 — Data-driven lessons.** Move lesson content into a local `data/lessons.json`. `lesson.html` reads a `?id=` query param and renders the matching entry. No hardcoded per-lesson HTML files after this point.
4. **Phase 4 — Supabase integration.** Real auth on Login, `role`-gated Admin Dashboard, `lessons` table replaces the local JSON, Admin CRUD cards actually insert/update/delete rows, PDFs served from Supabase Storage.
5. **Phase 5 — Polish & deploy.** Quiz grading (client-side against stored answers), loading/error states on all Supabase calls, deploy to Vercel/Netlify.

**Do not jump to Phase 4 (Supabase/auth) before Phases 1–3 are working.** I want to understand each layer before adding the next.

## Folder structure to use
```
visuallearn-csharp/
├── index.html
├── lesson.html
├── notes.html
├── login.html
├── admin.html
├── css/
│   ├── base.css
│   ├── layout.css
│   └── components.css
├── js/
│   ├── nav.js
│   ├── search.js
│   ├── lessons.js
│   ├── auth.js
│   └── admin.js
├── data/
│   └── lessons.json
└── assets/
```

## Working rules for Cursor
- Work **one page or one phase at a time**. Don't generate the whole site in a single pass.
- Before writing Supabase/auth code (Phase 4), briefly explain the plan first — table structure, what RLS policy is being used and why — before generating it.
- Match the Figma design's actual values (spacing, color hex codes, font sizes) rather than approximating — ask me for the Figma node/values if unsure rather than guessing.
- Keep CSS organized by the three files above — don't dump everything into one stylesheet.
- After finishing a page or feature, stop and let me review before continuing to the next one.
- If something requires a concept I likely don't know yet (e.g. RLS, async/await, fetch), flag it explicitly and explain briefly rather than silently using it.

## Definition of done
The site is "done" when: all 5 pages match the Figma design responsively, lesson content is fully data-driven from Supabase, login/roles actually gate the admin dashboard, admin CRUD actually persists changes, and the site is deployed and reachable via a public URL.
