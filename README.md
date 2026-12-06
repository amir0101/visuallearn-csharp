# VisualLearn C#

An interactive, data-driven web learning platform for the **CPE 317 · Visual Programming (C#)** course. Built with vanilla HTML5, CSS3, and JavaScript on the frontend, and **Firebase** (Authentication + Cloud Firestore) on the backend.

---

## Pages

1. **Home (`index.html`)** — Hero section with C# code preview and a dynamic **Featured lessons** bento grid (`js/home.js`).
2. **Lessons (`lesson.html`)** — 3-column data-driven lesson reader (`?id=<slug>`) with a left module curriculum sidebar, center lesson article (headings, paragraphs with `**bold**` formatting, copyable code blocks, image blocks/placeholders, practice prompt, auto-graded quiz, prev/next navigation), and a right sidebar for Key Concepts, PDF download, and progress.
3. **Notes & Resources (`notes.html`)** — Module-grouped library of lesson PDFs and resources with live keyword search (`js/notes.js`).
4. **Log in (`login.html`) & Sign up (`signup.html`)** — Email/password authentication via Firebase Auth with Remember Me persistence, Forgot Password reset, and role-based redirection.
5. **Admin Dashboard (`admin.html`)** — Role-gated instructor dashboard (`Auth.requireAdmin()` + `firestore.rules`) with live lesson stats, status filter tabs, one-click **Seed sample lessons**, and a create/edit/delete lesson modal (`js/admin.js`).

---

## Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 (custom properties in `css/base.css`, layout in `css/layout.css`, UI components in `css/components.css`), and ES2020+ JavaScript (no frameworks or build step).
- **Typography:** `Red Hat Display`, `Instrument Sans`, and `Red Hat Mono` via Google Fonts.
- **Backend (Firebase Spark Free Tier):**
  - **Firebase Authentication** — Email/password login, signup, and password reset.
  - **Cloud Firestore** — `lessons` and `profiles` collections protected by `firestore.rules`.
  - **Offline Fallback** — `data/lessons.json` is used automatically when Firestore is unreachable or unconfigured.
- **PDF & Image Hosting:** Google Drive share links or static files inside `assets/pdfs/`.
- **Hosting:** Static hosting (Netlify / GitHub Pages / Vercel).

---

## Folder Structure

```text
visuallearn-csharp/
├── index.html          # Landing page + dynamic Featured Lessons grid
├── lesson.html         # 3-column data-driven lesson reader (?id=...)
├── notes.html          # Module-grouped PDF & resources browser
├── login.html          # Sign-in page
├── signup.html         # Student registration page
├── admin.html          # Role-gated instructor dashboard
├── firestore.rules     # Cloud Firestore security rules
├── _redirects          # Netlify routing rules
├── css/
│   ├── base.css        # Design tokens (colors, fonts, spacing, radii)
│   ├── layout.css      # Header, footer, grids, responsive breakpoints
│   └── components.css  # Buttons, cards, badges, code blocks, quizzes, modals
├── js/
│   ├── config.js       # Firebase configuration (fbApp, fbAuth, fbDb)
│   ├── auth.js         # Session helpers, navbar chip, role gating
│   ├── home.js         # Dynamic Featured Lessons grid on index.html
│   ├── lessons.js      # Curriculum sidebar, block renderer, quiz grader
│   ├── notes.js        # Resource grouping & live search
│   ├── admin.js        # Admin CRUD, status tabs, Seed, modal editor
│   ├── nav.js          # Mobile hamburger menu & sidebar active state
│   └── search.js       # Legacy notes filter
├── data/
│   └── lessons.json    # Starter lessons & offline fallback
└── assets/
    └── favicon.svg     # Brand mark
```

---

## Local Development

Run a local static server from the project root (opening HTML files directly via `file://` will block `fetch()` calls):

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
