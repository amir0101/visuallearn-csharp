# VisualLearn C# — A Web-Based Interactive Learning Platform for the C# Programming Language

## Final Project Report

**Course:** Visual Programming (C#)
**Project Title:** VisualLearn C# — An Interactive, Data-Driven Web Platform for Learning C# Fundamentals
**Date:** July 2026

---

## Abstract

This report presents **VisualLearn C#**, a fully-functional web-based learning platform designed to support an introductory C# / Visual Programming course. The platform delivers bite-sized lessons with embedded, syntax-highlighted code examples, auto-graded multiple-choice quizzes, downloadable PDF notes, and a role-based admin dashboard that lets instructors create, edit, and publish lessons without writing code. The frontend is built with vanilla HTML5, CSS3, and JavaScript (ES2020+); the backend is provided entirely by Supabase (a managed Postgres service with built-in authentication, row-level security, and file storage). The architecture deliberately avoids heavy frameworks or build tooling so that the project remains approachable, auditable, and easy to deploy to any static-hosting provider.

The result is a complete learning management system — student-facing content pages, authentication with role-based access control, a protected instructor CRUD dashboard, client-side quiz grading, an offline fallback mode, and PDF resource management — delivered as a ~130 KB static codebase.

---

## 1. Introduction

### 1.1 Problem Statement

Students learning their first compiled language (such as C#) typically jump between scattered resources: textbook chapters, slide PDFs, scattered online tutorials, and in-class exercises. Fragmentation makes it hard to form a clear mental model of how concepts build on each other. Instructors, meanwhile, often lack a simple, no-cost way to publish and update lesson content without maintaining a full CMS installation.

### 1.2 Objectives

VisualLearn C# was designed to satisfy five concrete objectives:

1. **Data-driven content.** One HTML template renders any lesson; content lives in structured JSON so no lesson requires a new page.
2. **Low barrier to use.** The platform must work in any modern browser with no installation, no plugins, and no student account required to read lessons.
3. **Role-based content management.** Instructors must be able to create, edit, publish, and archive lessons (and upload PDF resources) from a protected admin dashboard; students must be *unable* to modify content even if they attempt to do so through developer tools.
4. **Immediate feedback.** Every lesson should end with an auto-graded multiple-choice quiz that highlights correct and incorrect answers.
5. **Deployable for free.** The entire frontend must be static so it can be hosted on free tiers (Netlify, Vercel, GitHub Pages) with no server maintenance.

### 1.3 Scope

The platform targets the C# / .NET fundamentals curriculum typically covered in a first-semester Visual Programming course: setup, variables and types, control flow, methods, object-oriented programming, collections, and exception handling. The architecture is general enough that new modules (LINQ, async/await, file I/O, GUI programming with WinForms/WPF) can be added later by instructors without developer involvement.

---

## 2. Theoretical Background

### 2.1 Pedagogical Design

The platform borrows from several established instructional design principles:

- **Bite-sized scaffolding (Miller, 1956; Sweller, 1988).** Each lesson targets a single learning objective, contains a worked example (one runnable code block), and ends with a short 2-question quiz. This limits cognitive load while providing spaced retrieval practice.
- **Worked examples followed by retrieval practice (Atkinson et al., 2000).** Lessons present a complete, commented code sample *before* asking the learner to produce anything.
- **Immediate formative feedback (Hattie & Timperley, 2007).** Quiz answers are graded instantly, incorrect choices are marked in red, the correct answer is revealed in green, and an overall percentage score is shown. This kind of feedback has among the largest effect sizes on student achievement (d ≈ 0.75).
- **Optional registration.** Because forcing sign-up creates friction, all lessons are readable without an account. Authentication is only required for admins and for future progress-tracking features.

### 2.2 Technologies Used

| Layer | Technology | Justification |
|---|---|---|
| Markup | HTML5 | Semantic elements for accessibility; no template engine needed. |
| Styling | CSS3 with custom properties | CSS variables (design tokens) centralise colours, spacing, and typography so the theme can be changed by editing a single file. |
| Client behaviour | Vanilla JavaScript (ES2020), `async`/`await`, `fetch` | No framework keeps bundle size small (~30 KB total), removes the build step, and makes the code directly readable by junior students. |
| Authentication & database | Supabase (managed PostgreSQL + GoTrue auth) | Provides email/password auth, Row Level Security, JSONB columns, and a JavaScript SDK via CDN. Free tier supports a full class of students. |
| File storage | Supabase Storage | S3-compatible bucket for PDF lesson notes, with RLS-integrated access control. |
| Hosting | Static file host (Netlify / Vercel) | Zero server maintenance; global CDN; automatic HTTPS. |
| External assets | Google Fonts (Inter, Fira Code), jsDelivr CDN for the Supabase SDK | Standard practice; no local vendoring needed. |

### 2.3 Security Model: Row Level Security (RLS)

Traditional web platforms enforce permissions *in* server code (e.g., "if the user is an admin, run this SQL query"). RLS flips that model: the database itself enforces authorization on every row of every table, regardless of which client connects. Policies are written in SQL and attached directly to tables; every `SELECT`, `INSERT`, `UPDATE`, or `DELETE` is evaluated against those policies.

For VisualLearn C#, the RLS design is:

- **`profiles` table** — a user may only read or update their own row (`auth.uid() = id`). A database trigger automatically creates a profile row when a new user signs up, defaulting to `role = 'student'`.
- **`lessons` table** — *anyone* (anonymous visitors included) may read published lessons; only users whose `profiles.role = 'admin'` may insert, update, or delete.
- **`lesson-pdfs` storage bucket** — public read (so PDFs can be linked directly); only admins may upload or delete.

Crucially, *no* amount of client-side tampering (e.g. modifying JS in DevTools, or issuing raw HTTP requests) can bypass these rules — they are enforced by the database itself. This is the key property that lets a static frontend be safely used for content management.

### 2.4 Architecture Overview

The system follows a **three-tier static-JAMstack** pattern:

```
┌──────────────┐       ┌────────────────────┐       ┌──────────────┐
│  Browser     │  HTTPS │  Static host       │  ──── │  Static      │
│  (student /  │ ──────▶│  (Netlify/Vercel)  │       │  HTML/CSS/JS │
│   instructor)│       └────────────────────┘       └──────────────┘
│              │
│              │                 ┌─────────────────────────────┐
│              │   supabase-js   │  Supabase (Postgres + Auth  │
│              │ ───────────────▶│  + Storage)                 │
│              │   REST over HTTPS│                             │
└──────────────┘                 │  • auth.users               │
                                 │  • public.profiles  (RLS)   │
                                 │  • public.lessons   (RLS)   │
                                 │  • lesson-pdfs bucket (RLS) │
                                 └─────────────────────────────┘
```

The frontend has no server of its own. After the initial page load, all data operations are direct `fetch` calls from the browser to Supabase's RESTful PostgREST endpoint, authenticated with a public "anon" key that is safe to ship in client code (RLS is what actually restricts access, not secrecy of the key).

---

## 3. System Design

### 3.1 Database Schema

Two relational tables (plus one storage bucket) were designed:

**`public.profiles`** extends Supabase's built-in `auth.users` with application-specific role information.

| Column | Type | Constraints | Purpose |
|---|---|---|---|
| `id` | `uuid` | PK, FK → `auth.users(id)`, ON DELETE CASCADE | Links the profile to its auth user. |
| `role` | `text` | NOT NULL, CHECK ∈ {`student`, `admin`}, default `'student'` | Authorization role. |
| `created_at` | `timestamptz` | NOT NULL, default `now()` | Audit timestamp. |

**`public.lessons`** stores all course content.

| Column | Type | Purpose |
|---|---|---|
| `id` | `text` (PK) | URL slug, e.g. `variables-and-types`. |
| `title`, `module`, `difficulty`, `duration`, `author`, `updated` | `text` | Display metadata. |
| `content` | `jsonb` | Ordered array of content blocks (paragraph, heading, code). |
| `concepts` | `jsonb` | Array of key-concept strings for the sidebar. |
| `practice` | `jsonb` (nullable) | Optional practice prompt. |
| `quiz` | `jsonb` (nullable) | Array of `{q, options[], answer}` objects. |
| `pdf_name`, `pdf_size`, `pdf_pages`, `pdf_path` | `text` (nullable) | Metadata + path for the attached PDF in the storage bucket. |
| `status` | `text` | CHECK ∈ {`published`, `draft`, `archived`}, default `'published'`. |

Using `jsonb` for content, concepts, quiz, and practice is a deliberate schema choice: it gives the admin dashboard the flexibility to store arbitrary rich lesson structure without future schema migrations, while keeping per-lesson reads to a single query.

A trigger function `handle_new_user()` runs `AFTER INSERT ON auth.users` to guarantee that a profile row always exists for every registered user, eliminating a whole class of null-role bugs.

### 3.2 Folder Structure

```
visuallearn-csharp/
├── index.html          Landing page with hero + lesson bento grid
├── lesson.html         Single data-driven lesson template (?id=...)
├── notes.html          Grouped PDF/resources browser
├── login.html          Email/password sign-in
├── signup.html         New student account creation
├── admin.html          Instructor dashboard (gated)
├── css/
│   ├── base.css        Design tokens (colours, spacing, typography, reset)
│   ├── layout.css      Page-level grid, navigation, responsive breakpoints
│   └── components.css  Reusable UI pieces (buttons, cards, badges,
│                        code blocks, quiz states, modals, spinners)
├── js/
│   ├── config.js       Supabase URL + anon key, client factory
│   ├── auth.js         Session helpers, header rendering, role gating
│   ├── lessons.js      Lesson loader, block renderer, quiz grader
│   ├── admin.js        Dashboard CRUD, PDF upload, stats, tab filtering
│   ├── notes.js        Resource browser: module grouping, search, fallback
│   ├── nav.js          Mobile hamburger, sidebar active-state
│   └── search.js       (legacy) notes filter
├── data/lessons.json   Offline fallback (mirrors the DB seed data)
├── assets/favicon.svg  Brand mark
└── sql/
    ├── setup.sql           Full schema, RLS, trigger, seed lessons
    ├── fix-trigger.sql     Repair for early trigger-function issue
    ├── lockdown-admin.sql  Forces new signups to role='student'
    ├── promote-me.sql      Helper to make a user admin
    └── storage.sql         Creates the PDF bucket + its RLS policies
```

### 3.3 Page-by-Page Behaviour

- **`index.html` (Landing).** Hero copy, call-to-action, a bento-style grid of featured lessons (hard-coded at launch, data-driven cards in a future iteration), and footer links. The navigation header dynamically swaps the static "Log in / Get started" buttons for a role badge + name + Log out button when the user is authenticated.
- **`lesson.html?id=...` (Lesson).** Reads the `id` query parameter, fetches the corresponding lesson (from Supabase, falling back to `data/lessons.json` if the network is unavailable), and renders: breadcrumb, title, metadata badges (difficulty/duration/module), author byline, a sequence of content blocks (paragraphs → `<p>`, headings → `<h2>`, code → syntax-ready `<pre>` with a working Copy button), a key-concepts checklist sidebar, a PDF download card (disabled gracefully when no PDF exists), a progress bar, an auto-graded quiz with green/red feedback and percentage score, and prev/next navigation.
- **`notes.html` (Resources).** Loads all published lessons, groups them by module in a sidebar, and renders a card grid — each card either links to the lesson's PDF (if uploaded) or back to the lesson (if no PDF yet). A live search input filters cards by title or module.
- **`login.html` & `signup.html`.** Split-screen forms. Client-side validation (email format, password ≥ 6 characters) runs before hitting Supabase. On success, users are redirected by role (admin → `admin.html`, student → `index.html`); on error a friendly red message is shown.
- **`admin.html` (Dashboard).** Gated server-side by RLS and client-side by a `requireAdmin()` gate that bounces unauthenticated users to login. Features:
  - Four summary stat cards (Total / Published / Drafts / Archived) computed live from the database.
  - Tabs to filter the lesson table by status.
  - A CRUD table of lessons (edit / delete per row).
  - A modal form to create/edit lessons, including a file input that uploads PDFs directly to the `lesson-pdfs` bucket and records the path in the lesson row.
  - Full error reporting and disabled-submit states during network operations.

### 3.4 Quiz Grading Algorithm

After the user clicks "Submit answers", the grader:

1. Iterates each question in order.
2. Reads the selected radio value (if any).
3. Compares it to the stored `answer` index.
4. Adds `.is-correct` (green background/border) to the right answer and `.is-wrong` (red) to any wrong selection.
5. Appends a ✓ / ✗ feedback line below each question.
6. Computes a percentage score and shows a coloured result banner:
   - 100% → 🏆 Perfect (green)
   - ≥ 60% → 👍 Nice work (amber)
   - < 60% → 📖 Review recommended (red)
   - Any unanswered → warning to answer every question first.
7. Replaces the submit button with a **Try again** button that resets all inputs, styles, and feedback.

The answer key is stored in the database alongside the question text, so instructors can edit quizzes via the admin UI.

### 3.5 Resilience & Offline Behaviour

- If Supabase is unreachable (e.g. no internet, or the project is being previewed locally before credentials are set), the lesson page falls back to `data/lessons.json` and shows a dismissible yellow "offline – showing local data" banner.
- All network operations (login, signup, save, delete, upload) use `try/catch` and render a human-readable error inline rather than failing silently or alert()-cursing the user.
- All forms disable their submit button while a request is in flight to prevent double-submits.
- Static assets are served with cache-busting query parameters (`?v=X.Y.Z`) so new deploys immediately reach returning users.

---

## 4. Implementation Details

### 4.1 Styling System

The CSS is split into three responsibilities:

1. **`base.css`** declares CSS custom properties on `:root` (the "design tokens") — e.g. `--color-primary: #4f46e5;`, `--space-4: 1rem;`, `--radius-md: 12px;` — plus a modern CSS reset and typographic scale. Changing the brand colour requires editing exactly one line.
2. **`layout.css`** handles page geometry (header height, container max-width, bento grid for the landing page, two-column lesson/notes layout, responsive breakpoints, mobile nav).
3. **`components.css`** defines reusable UI elements (`.btn`, `.card`, `.badge`, `.table`, `.modal-overlay`, `.spinner-inline`, `.quiz-option.is-correct/.is-wrong`, `.lesson-status`, `.offline-banner`, stat cards, role cards, segmented toggles, and pagination).

### 4.2 Authentication Flow

1. User submits the signup form with email + password.
2. `auth.signUp()` calls the Supabase JS SDK, which POSTs to `/auth/v1/signup`.
3. On success, Supabase creates an entry in `auth.users` and the `handle_new_user()` trigger inserts a row in `profiles` with `role = 'student'`.
4. Depending on project settings the user either receives a confirmation email or is logged in immediately.
5. After email confirmation (or immediately if disabled), the login form exchanges credentials for a JWT stored in `localStorage`.
6. Every subsequent Supabase request sends the JWT; RLS policies evaluate `auth.uid()` against that JWT.
7. `auth.js` listens to `onAuthStateChange()` and re-renders the header automatically when the session appears/disappears.

### 4.3 Content Editing Workflow (Instructor)

1. Instructor logs in → redirected to `/admin.html`.
2. **+ New lesson** opens a modal with fields for id, title, module, difficulty, duration, author, status, content (JSON array), concepts (JSON array), and an optional PDF.
3. On Save, the client first uploads the PDF (if any) to `lesson-pdfs/pdfs/<id>/<filename>` via `sb.storage.from('lesson-pdfs').upload(...)`, then upserts the lesson row with `pdf_path`, `pdf_name`, and `pdf_size` populated.
4. The lesson table re-renders; stat cards recompute; the new lesson appears instantly for all students.
5. Edit opens the same modal pre-filled; Delete asks for confirmation then removes both the row and (best-effort) the associated PDF.

### 4.4 Accessibility & Usability

- Semantic HTML (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`, `<button type="button">`, `<label for=...>`) throughout.
- All interactive controls are keyboard-reachable; focus ring styled via `:focus-visible`.
- Mobile-responsive at a single breakpoint (~900 px) with a hamburger menu.
- Form errors and network errors are reported with colour + text, never colour alone.
- Decorative icons are wrapped in elements with `aria-hidden` semantics via emoji/spans; form buttons have visible text.

---

## 5. Testing

### 5.1 Test Approach

Testing was performed manually against a live Supabase project across the following scenarios, repeatedly on both desktop (Chrome) and mobile (responsive dev tools):

| # | Test case | Expected | Result |
|---|---|---|---|
| T1 | Visit `/` as anonymous | Hero + 7 lesson cards render; "Log in / Get started" visible | ✅ Pass |
| T2 | Visit `/lesson.html?id=introduction-to-csharp` as anonymous | Renders content, code blocks, quiz, "PDF coming soon"; quiz grades correctly | ✅ Pass |
| T3 | Submit quiz with no answers | Warns to answer all questions | ✅ Pass |
| T4 | Submit quiz with 2/2 correct | 🏆 100% score, green, Try again appears | ✅ Pass |
| T5 | Submit quiz with 1/2 correct | 50%, red banner, wrong answer marked red | ✅ Pass |
| T6 | Sign up as student | Account created; lands on `/`; "Admin" link hidden; cannot load `/admin.html` (redirected to login) | ✅ Pass |
| T7 | Promote student to admin via SQL, log in | Lands on `/admin.html`; stat cards show live counts; CRUD works | ✅ Pass |
| T8 | Admin uploads a PDF to a lesson | PDF uploads to storage; Notes page shows card; Lesson page PDF button works | ✅ Pass |
| T9 | Anon attempts to POST a lesson via raw API | HTTP 401/42501 "violates row-level security" | ✅ Pass |
| T10 | Notes page search | Filters cards by title/module live as user types | ✅ Pass |
| T11 | Offline/simulated Supabase failure | Lesson page falls back to `lessons.json` and shows offline banner | ✅ Pass |
| T12 | Mobile view (<900 px) | Nav collapses to hamburger; grids reflow single-column | ✅ Pass |

### 5.2 Initial Issues & Resolutions

During development, the following issues were encountered and corrected:

1. **Signup-mode toggle not functioning** — The mode radio was placed outside the `<form>` tag so `form.querySelectorAll` could not locate it. Resolved by splitting login and signup into two dedicated pages.
2. **Trigger function body incomplete** — A markdown-conversion artifact removed the `end; $$;` of the `handle_new_user()` trigger, causing profile rows not to be created. Fixed with `fix-trigger.sql` that also backfills any missed rows.
3. **Client self-promotion to admin** — The original signup form allowed any user to choose role=admin, which the trigger copied into the database. Fixed by removing the role picker from signup and rewriting the trigger to *force* `role='student'`, with a dedicated SQL helper `promote_to_admin(email)` for legitimate admin grants.
4. **Browser caching stale JS** — Added `?v=` cache-busting query parameters to all local assets and `Cache-Control: no-cache` meta tags during development.
5. **Storage policy permission error** — The initial storage script attempted `ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY`, which Supabase's restricted role cannot do (RLS is already enabled). Removed the redundant statement.

---

## 6. Results & Discussion

The finished platform satisfies all five objectives set out in Section 1.2:

1. **Data-driven content:** Adding a lesson is a single INSERT into the `lessons` table (or a form submit on the admin page); no new HTML is ever required.
2. **Low barrier:** Lessons are readable without registration; the total page weight on first load is under 130 KB plus the Google Fonts and Supabase SDK (~70 KB combined).
3. **Role-based CMS:** Admin dashboard with full CRUD and PDF upload; RLS-enforced so client-side tampering cannot escalate privileges.
4. **Immediate feedback:** Client-side quiz grading with per-question feedback and a score banner.
5. **Free deployment:** The site is static and deploys to Netlify Drop by dragging a zip file.

### 6.1 Limitations & Future Work

- **Progress tracking.** The schema supports it (a future `lesson_progress` table keyed on `(user_id, lesson_id)`) but it was out of scope for this phase.
- **Social login.** Google/GitHub buttons are visually present but disabled; Supabase supports them in one click each.
- **In-browser C# execution.** The ideal next step is integrating a client-side C# runner (e.g. Blazor WASM or a remote eval service) so the "Try it yourself" exercises become interactive. This feature was deliberately removed in the current version rather than shipping a placeholder.
- **Rich content editor.** The admin form currently asks instructors to edit raw JSON for `content` and `concepts`. A visual block editor (Add Paragraph / Add Heading / Add Code buttons) would reduce friction for non-technical instructors.
- **Analytics.** Stat cards currently show lesson counts; "active students" and "completion rate" require an event/progress table.

---

## 7. Conclusion

VisualLearn C# demonstrates that a complete, secure, production-style learning platform can be built with nothing more than vanilla web technologies and a managed backend-as-a-service. By leaning on Postgres's Row Level Security for authorization, a static frontend avoids the operational complexity of a custom API server while retaining full CRUD capabilities for instructors. The codebase remains small enough to be read in a single sitting, which makes it a pedagogical artifact in itself — students of web development can study it as a worked example of modern, framework-free frontend design.

---

## 8. References

1. Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from Examples: Instructional Principles from the Worked Examples Research. *Review of Educational Research*, 70(2), 181–214.
2. Hattie, J., & Timperley, H. (2007). The Power of Feedback. *Review of Educational Research*, 77(1), 81–112.
3. Miller, G. A. (1956). The magical number seven, plus or minus two: Some limits on our capacity for processing information. *Psychological Review*, 63(2), 81–97.
4. Sweller, J. (1988). Cognitive load during problem solving: Effects on learning. *Cognitive Science*, 12(2), 257–285.
5. Supabase Documentation — Row Level Security. https://supabase.com/docs/guides/auth/row-level-security
6. MDN Web Docs — HTML, CSS, JavaScript references. https://developer.mozilla.org/
7. PostgreSQL Documentation — JSON Types. https://www.postgresql.org/docs/current/datatype-json.html
