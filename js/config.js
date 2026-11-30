/* =========================================================
   config.js — Supabase connection (EDIT THE TWO VALUES)
   ---------------------------------------------------------
   How to get them (free):
     1. Create a project at https://supabase.com
     2. Project Settings → API
     3. Copy "Project URL" and the "anon public" key below.
   The anon key is designed to be public — Row Level Security
   (see sql/setup.sql) is what actually protects your data.
   Until these are filled in, the site falls back to the local
   data/lessons.json so you can preview everything.
   ========================================================= */

const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

// Have the keys been filled in? (used to pick live mode vs fallback)
function supabaseConfigured() {
  return SUPABASE_URL.startsWith('http') &&
         SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY' &&
         SUPABASE_ANON_KEY !== 'PASTE_YOUR_SUPABASE_ANON_KEY';
}

// Create the client once. `supabase` is the global from the CDN <script>.
// (If Supabase isn't loaded — e.g. offline preview — `sb` stays null and
// the rest of the app uses the local JSON fallback.)
let sb = null;
if (supabaseConfigured() && typeof supabase !== 'undefined') {
  sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
