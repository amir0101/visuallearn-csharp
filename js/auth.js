/* =========================================================
   auth.js — Firebase authentication + session UI
   ---------------------------------------------------------
   Uses `fbAuth` and `fbDb` created in config.js.
   Exposes window.Auth with: signUp, signIn, signOut,
   getUserRole, requireAdmin, initHeader.
   ========================================================= */

(function () {
  // Wait for Firebase Auth to finish restoring the saved session.
  function waitForAuthReady() {
    if (!fbAuth) return Promise.resolve(null);
    return new Promise((resolve) => {
      const unsubscribe = fbAuth.onAuthStateChanged((user) => {
        unsubscribe();
        resolve(user || null);
      });
    });
  }

  // Read the logged-in user's role from the Firestore `profiles` collection.
  async function getUserRole(userId) {
    if (!fbDb || !userId) return null;
    try {
      const snap = await fbDb.collection('profiles').doc(userId).get();
      if (!snap.exists) return null;
      const data = snap.data();
      return (data && data.role) || null;
    } catch (e) {
      console.warn('[auth] getUserRole failed:', e);
      return null;
    }
  }

  // Sign up. Firestore security rules enforce role='student' server-side.
  async function signUp(email, password, role, extraMeta) {
    if (!fbAuth || !fbDb) {
      return { data: { user: null }, error: new Error('Firebase is not configured.') };
    }
    try {
      const cred = await fbAuth.createUserWithEmailAndPassword(email, password);
      const user = cred.user;
      const fullName = extraMeta && extraMeta.full_name ? String(extraMeta.full_name).trim() : '';

      if (fullName && typeof user.updateProfile === 'function') {
        await user.updateProfile({ displayName: fullName });
      }

      await fbDb.collection('profiles').doc(user.uid).set({
        email: user.email || email,
        full_name: fullName,
        role: 'student',
        created_at: firebase.firestore.FieldValue.serverTimestamp(),
      });

      return { data: { user }, error: null };
    } catch (error) {
      return { data: { user: null }, error };
    }
  }

  async function signIn(email, password, remember) {
    if (!fbAuth) {
      return { data: { user: null }, error: new Error('Firebase is not configured.') };
    }
    try {
      if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
        const persistence = remember === false
          ? firebase.auth.Auth.Persistence.SESSION
          : firebase.auth.Auth.Persistence.LOCAL;
        await fbAuth.setPersistence(persistence);
      }
      const cred = await fbAuth.signInWithEmailAndPassword(email, password);
      return { data: { user: cred.user }, error: null };
    } catch (error) {
      return { data: { user: null }, error };
    }
  }

  async function resetPassword(email) {
    if (!fbAuth) {
      return { error: new Error('Firebase is not configured.') };
    }
    try {
      await fbAuth.sendPasswordResetEmail(email);
      return { error: null };
    } catch (error) {
      return { error };
    }
  }

  const AUTH_CACHE_KEY = 'vl_auth_cache';

  function readAuthCache() {
    try {
      const raw = localStorage.getItem(AUTH_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  function writeAuthCache(data) {
    try {
      if (data) localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(data));
      else localStorage.removeItem(AUTH_CACHE_KEY);
    } catch (_) { /* ignore storage errors */ }
  }

  function renderAuthChip(area, adminLinks, role, displayName, email) {
    document.body.classList.add('is-authed');
    adminLinks.forEach((a) => { a.hidden = (role !== 'admin'); });

    const isAdmin = role === 'admin';
    const safeName = escapeHtml(displayName || 'Account');
    const initial = escapeHtml(((displayName || 'A').trim().charAt(0) || 'A').toUpperCase());

    const roleIcon = isAdmin
      ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z"/></svg>';

    const logoutIcon =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>' +
        '<polyline points="16 17 21 12 16 7"/>' +
        '<line x1="21" y1="12" x2="9" y2="12"/>' +
      '</svg>';

    area.innerHTML =
      '<span class="auth-chip">' +
        '<span class="badge ' + (isAdmin ? 'badge-admin' : 'badge-student') + '" role="status">' +
          roleIcon +
          '<span>' + (isAdmin ? 'Admin' : 'Student') + '</span>' +
        '</span>' +
        '<span class="auth-divider" aria-hidden="true"></span>' +
        '<span class="auth-user" title="' + escapeHtml(email || '') + '">' +
          '<span class="auth-avatar" aria-hidden="true">' + initial + '</span>' +
          '<span class="auth-name">' + safeName + '</span>' +
        '</span>' +
        '<button type="button" class="btn btn-outline auth-logout-btn" id="logout-btn" title="Log out">' +
          logoutIcon +
          '<span>Log out</span>' +
        '</button>' +
      '</span>';

    const btn = document.getElementById('logout-btn');
    if (btn) btn.addEventListener('click', signOut);
  }

  async function signOut() {
    writeAuthCache(null);
    if (fbAuth) await fbAuth.signOut();
    window.location.href = 'index.html';
  }

  // GATE: if the visitor isn't a logged-in admin, bounce to login.
  async function requireAdmin() {
    if (!fbAuth || !fbDb) { window.location.href = 'login.html'; return false; }
    const user = await waitForAuthReady();
    if (!user) { window.location.href = 'login.html'; return false; }
    const role = await getUserRole(user.uid);
    if (role !== 'admin') { window.location.href = 'login.html'; return false; }
    return true;
  }

  // Render the logged-in state into every page's header:
  // replaces the "Log in / Get started" buttons with
  // a role badge, the user's email/name, and a Log out button.
  async function initHeader(userOverride) {
    const area = document.getElementById('auth-area');
    if (!area) return;
    if (!fbAuth) return;

    const user = userOverride !== undefined ? userOverride : await waitForAuthReady();
    const adminLinks = document.querySelectorAll('.admin-only');

    if (!user) {
      writeAuthCache(null);
      area.innerHTML = '';
      document.body.classList.remove('is-authed');
      adminLinks.forEach((a) => { a.hidden = true; });
      return;
    }

    const role = (await getUserRole(user.uid)) || 'student';
    const displayName = user.displayName || (user.email ? user.email.split('@')[0] : 'Account');
    const email = user.email || '';

    writeAuthCache({ role, displayName, email });
    renderAuthChip(area, adminLinks, role, displayName, email);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  window.Auth = { signUp, signIn, signOut, resetPassword, getUserRole, requireAdmin, initHeader };

  function boot() {
    // Render cached auth chip immediately so there is no navbar flicker while Firebase restores session.
    const cached = readAuthCache();
    const area = document.getElementById('auth-area');
    if (cached && area && fbAuth) {
      const adminLinks = document.querySelectorAll('.admin-only');
      renderAuthChip(area, adminLinks, cached.role || 'student', cached.displayName || 'Account', cached.email || '');
    }

    if (fbAuth && typeof fbAuth.onAuthStateChanged === 'function') {
      fbAuth.onAuthStateChanged((user) => {
        initHeader(user);
      });
    } else {
      initHeader(null);
    }
  }

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
