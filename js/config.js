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
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'YOUR_MESSAGING_SENDER_ID',
  appId: 'YOUR_APP_ID',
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
