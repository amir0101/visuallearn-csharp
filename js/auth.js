/* =========================================================
   auth.js — Phase 4: authentication + session UI
   ---------------------------------------------------------
   Uses the `sb` client created in config.js.
   Exposes window.Auth with: signUp, signIn, signOut,
   getUserRole, requireAdmin, initHeader.
   ========================================================= */

(function () {
  // Read the logged-in user's role from the profiles table.
  async function getUserRole(userId) {
    if (!sb || !userId) return null;
    try {
      const { data, error } = await sb
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return data.role;
    } catch (e) {
      console.warn('[auth] getUserRole failed:', e);
      return null;
    }
  }

  // Sign up. The DB trigger forces role='student' server-side,
  // but we send it in metadata anyway (useful for audits).
  async function signUp(email, password, role, extraMeta) {
    const metadata = Object.assign(
      { role: role || 'student' },
      extraMeta || {}
    );
    return sb.auth.signUp({
      email,
      password,
      options: { data: metadata },
    });
  }

  async function signIn(email, password) {
    return sb.auth.signInWithPassword({ email, password });
  }

  async function signOut() {
    if (sb) await sb.auth.signOut();
    // Clear any local state and go home
    window.location.href = 'index.html';
  }

  // GATE: if the visitor isn't a logged-in admin, bounce to login.
  async function requireAdmin() {
    if (!sb) { window.location.href = 'login.html'; return false; }
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { window.location.href = 'login.html'; return false; }
    const role = await getUserRole(user.id);
    if (role !== 'admin') { window.location.href = 'login.html'; return false; }
    return true;
  }

  // Render the logged-in state into every page's header:
  // replaces the "Log in / Get started" buttons with
  // a role badge, the user's email/name, and a Log out button.
  async function initHeader() {
    const area = document.getElementById('auth-area');
    if (!area) return;
    if (!sb) return;

    const { data: { user } } = await sb.auth.getUser();

    // Admin links are hidden by default (hidden attribute in HTML);
    // show them only if current user is admin.
    const adminLinks = document.querySelectorAll('.admin-only');

    if (!user) {
      area.innerHTML = '';
      document.body.classList.remove('is-authed');
      adminLinks.forEach((a) => a.hidden = true);
      return;
    }

    const role = await getUserRole(user.id) || 'student';
    const meta = user.user_metadata || {};
    const displayName = meta.full_name || meta.name || (user.email ? user.email.split('@')[0] : 'Account');

    document.body.classList.add('is-authed');
    adminLinks.forEach((a) => a.hidden = (role !== 'admin'));

    area.innerHTML =
      '<span class="auth-chip">' +
        '<span class="badge ' + (role === 'admin' ? 'badge-primary' : '') + '">' +
          (role === 'admin' ? '🛡️ Admin' : '🎓 Student') +
        '</span>' +
        '<span class="auth-name" title="' + escapeHtml(user.email || '') + '">' + escapeHtml(displayName) + '</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="logout-btn" title="Log out">Log out</button>' +
      '</span>';

    const btn = document.getElementById('logout-btn');
    if (btn) btn.addEventListener('click', signOut);
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }

  window.Auth = { signUp, signIn, signOut, getUserRole, requireAdmin, initHeader };

  // Render the header as soon as the DOM is ready…
  function boot() {
    initHeader();

    // …and re-render whenever the auth session changes (login, logout,
    // tab-refresh with a saved session, etc.). This also fixes the race
    // where initHeader runs before the Supabase session is restored.
    if (sb && sb.auth && typeof sb.auth.onAuthStateChange === 'function') {
      sb.auth.onAuthStateChange(() => {
        initHeader();
      });
    }
  }

  if (document.readyState !== 'loading') boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
