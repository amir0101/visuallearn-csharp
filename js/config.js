/* =========================================================
   config.js — Firebase connection (EDIT THE VALUES BELOW)
   ---------------------------------------------------------
   How to get them (free Spark plan):
     1. Create a project at https://console.firebase.google.com
     2. Project Settings -> Your apps -> Add app (Web)
     3. Copy the firebaseConfig object values below.
   The Web API key is designed to be public — Firestore
   Security Rules (see firestore.rules) are what actually
   protect your data.
   Until these are filled in, the site falls back to the local
   data/lessons.json so you can preview everything.
   ========================================================= */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC5W3m1EqUcdZg_-TLqdMvpgCuHoPfdPGo',
  authDomain: 'visuallearn-csharp.firebaseapp.com',
  projectId: 'visuallearn-csharp',
  storageBucket: 'visuallearn-csharp.firebasestorage.app',
  messagingSenderId: '895477993740',
  appId: '1:895477993740:web:81a0b18e31ca6f5c4f3929',
  measurementId: 'G-L4VX94GQEV',
};

// Have the keys been filled in? (used to pick live mode vs fallback)
function firebaseConfigured() {
  return (
    typeof FIREBASE_CONFIG === 'object' &&
    FIREBASE_CONFIG !== null &&
    typeof FIREBASE_CONFIG.apiKey === 'string' &&
    FIREBASE_CONFIG.apiKey !== '' &&
    FIREBASE_CONFIG.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    typeof FIREBASE_CONFIG.projectId === 'string' &&
    FIREBASE_CONFIG.projectId !== '' &&
    FIREBASE_CONFIG.projectId !== 'YOUR_PROJECT_ID'
  );
}

// Create the Firebase clients once using the compat CDN <script>s.
// (If Firebase isn't loaded or configured — e.g. offline preview —
// `fbAuth` and `fbDb` stay null and the app uses data/lessons.json.)
let fbApp = null;
let fbAuth = null;
let fbDb = null;

if (firebaseConfigured() && typeof firebase !== 'undefined') {
  fbApp = firebase.apps && firebase.apps.length
    ? firebase.app()
    : firebase.initializeApp(FIREBASE_CONFIG);
  fbAuth = firebase.auth();
  fbDb = firebase.firestore();
}

/* ---- Shared natural module & lesson sorting ---- */
function parseModuleNumber(mod) {
  const m = String(mod || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : null;
}

function compareModules(modA, modB) {
  const numA = parseModuleNumber(modA);
  const numB = parseModuleNumber(modB);
  if (numA !== null && numB !== null && numA !== numB) return numA - numB;
  if (numA !== null && numB === null) return -1;
  if (numA === null && numB !== null) return 1;
  return String(modA || '').localeCompare(String(modB || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function parseLessonNumberParts(lesson) {
  if (lesson && typeof lesson.order === 'number' && !Number.isNaN(lesson.order)) {
    return [lesson.order];
  }
  const m = String((lesson && lesson.title) || '').trim().match(/^(\d+(?:\.\d+)*)/);
  return m ? m[1].split('.').map((n) => parseInt(n, 10)) : null;
}

function compareLessons(a, b) {
  const modCmp = compareModules(a && a.module, b && b.module);
  if (modCmp !== 0) return modCmp;

  const partsA = parseLessonNumberParts(a);
  const partsB = parseLessonNumberParts(b);
  if (partsA && partsB) {
    const len = Math.max(partsA.length, partsB.length);
    for (let i = 0; i < len; i++) {
      const va = i < partsA.length ? partsA[i] : 0;
      const vb = i < partsB.length ? partsB[i] : 0;
      if (va !== vb) return va - vb;
    }
  } else if (partsA && !partsB) {
    return -1;
  } else if (!partsA && partsB) {
    return 1;
  }

  return (
    String((a && a.title) || '').localeCompare(String((b && b.title) || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    }) || String((a && a.id) || '').localeCompare(String((b && b.id) || ''))
  );
}
