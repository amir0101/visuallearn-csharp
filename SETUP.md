# Turning on the backend (Firebase — Spark Free Tier)

Before you do these steps, the site still works — it loads sample lessons from
`data/lessons.json`. Completing the steps below turns on real login, admin role
gating, and live lesson creation/editing/deletion on Firebase's **Spark (free)**
plan (no credit card required).

## 1. Create a free Firebase project
- Go to https://console.firebase.google.com and click **Add project**.
- Give it a name (e.g. `visuallearn-csharp`) and finish creating it.

## 2. Enable Email/Password Authentication
- In the left sidebar: **Build → Authentication → Get started**.
- Under **Sign-in method**, click **Email/Password**, enable it, and click **Save**.
- Go to **Authentication → Settings → Authorized domains** and make sure
  `localhost` is listed (and add your deployed domain later, e.g. `yourname.github.io`).

## 3. Create the Cloud Firestore database
- In the left sidebar: **Build → Firestore Database → Create database**.
- Pick **Start in production mode** and choose a region close to you.
- Open the **Rules** tab, paste the entire contents of `firestore.rules` from this
  repo, and click **Publish**.

## 4. Paste your Firebase config into `js/config.js`
- Go to **Project Settings** (gear icon) → **Your apps** → click the Web icon (`</>`).
- Register an app nickname (e.g. `visuallearn-web`). You do not need to check
  Firebase Hosting unless you want to host there.
- Copy the `firebaseConfig` values into `js/config.js`:
  - `apiKey`
  - `authDomain`
  - `projectId`
  - `storageBucket`
  - `messagingSenderId`
  - `appId`

## 5. Run the site via a local server
(If you double-click the HTML files instead of using a server, Firebase and
`fetch()` calls may fail.)
```bash
python -m http.server 8000
```
Open http://localhost:8000/signup.html and create your account.

## 6. Promote yourself to Admin
- In the Firebase Console, open **Firestore Database → Data**.
- Open the `profiles` collection, click your user document (by UID), and change
  the `role` field from `student` to `admin`.
- Log in at http://localhost:8000/login.html — you will be redirected to
  `admin.html`.
- Click **Seed sample lessons** on the dashboard to import the starter lessons from
  `data/lessons.json` into Firestore.

## 7. Where to keep lesson PDFs (100% free)
Because Firebase Storage on new projects requires the Blaze plan, `admin.html`
uses a **PDF URL or path** field instead:
- **Option A — Google Drive:** Upload the PDF to Google Drive, set sharing to
  **"Anyone with the link" (Viewer)**, and paste the link into **PDF URL or path**.
- **Option B — Inside this repo (`assets/pdfs/`):** Put your `.pdf` files in an
  `assets/pdfs/` folder in the repository and enter `assets/pdfs/your-file.pdf`.
  They will deploy automatically with your static site (GitHub Pages, Netlify,
  Vercel, or Firebase Hosting).
