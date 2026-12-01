/* =========================================================
   admin.js — Dynamic admin dashboard (Cloud Firestore)
   ---------------------------------------------------------
   - Shows real counts (total / published / drafts / archived).
   - Renders the lesson table from Cloud Firestore.
   - Tabs filter by status.
   - PDF links support Google Drive URLs or static repo paths
     (e.g. assets/pdfs/Introduction to C#.pdf) — 100% Spark free tier.
   - Includes one-click "Seed sample lessons" when Firestore is empty.
   ========================================================= */

(function () {
  const tbody     = document.getElementById('lessons-tbody');
  const banner    = document.getElementById('admin-banner');
  const overlay   = document.getElementById('lesson-modal');
  const seedBtn   = document.getElementById('seed-lessons');
  const adminMain = document.getElementById('admin-main');

  // ---- If Firebase isn't configured, show a static warning and stop ----
  if (!fbDb || !fbAuth) {
    if (adminMain) adminMain.hidden = false;
    if (banner) {
      banner.textContent =
        'Firebase not configured — add your config in js/config.js ' +
        'and deploy firestore.rules to enable the live dashboard.';
      banner.style.color = 'var(--color-warning)';
    }
    wireTabs();
    return;
  }

  Auth.requireAdmin().then((ok) => {
    if (ok) {
      if (adminMain) adminMain.hidden = false;
      initDashboard();
    }
  });

  let lessonsCache = [];

  async function initDashboard() {
    document.getElementById('add-lesson').addEventListener('click', () => openModal(null));
    if (seedBtn) seedBtn.addEventListener('click', seedSampleLessons);
    wireTabs();
    wireModal();
    await loadLessons();
  }

  /* ---------- Load lessons + update stat cards ---------- */
  async function loadLessons() {
    tbody.innerHTML =
      '<tr><td colspan="5" class="table-loading">' +
      '<span class="spinner-inline"></span> Loading lessons…' +
      '</td></tr>';
    try {
      const snap = await fbDb.collection('lessons').get();
      const rows = snap.docs
        .map((doc) => Object.assign({ id: doc.id }, doc.data()))
        .sort((a, b) =>
          String(a.module || '').localeCompare(String(b.module || '')) ||
          String(a.title || '').localeCompare(String(b.title || ''))
        );
      lessonsCache = rows.map(rowToAdmin);
      renderRows(lessonsCache);
      updateStats(lessonsCache);
      if (seedBtn) seedBtn.hidden = lessonsCache.length > 0;
      setBanner('Connected to Firebase Firestore. ' + lessonsCache.length + ' lesson(s) in the database.', 'muted');
    } catch (err) {
      console.error('[admin] loadLessons error:', err);
      tbody.innerHTML =
        '<tr><td colspan="5"><div class="table-error">' +
        '<strong>Could not load lessons.</strong><br>' +
        '<span class="text-sm">' + escapeHtml(err.message || String(err)) + '</span>' +
        '</div></td></tr>';
      setBanner('Could not reach Firebase — check your config and Firestore rules.', 'danger');
      updateStats(null);
    }
  }

  async function seedSampleLessons() {
    if (!seedBtn) return;
    seedBtn.disabled = true;
    seedBtn.textContent = 'Seeding…';
    try {
      const res = await fetch('data/lessons.json');
      if (!res.ok) throw new Error('Failed to read data/lessons.json');
      const json = await res.json();
      const lessons = Array.isArray(json.lessons) ? json.lessons : [];
      const batch = fbDb.batch();

      lessons.forEach((l) => {
        const ref = fbDb.collection('lessons').doc(l.id);
        batch.set(ref, {
          id: l.id,
          title: l.title || '',
          module: l.module || '',
          difficulty: l.difficulty || '',
          duration: l.duration || '',
          updated: l.updated || formatMonthYear(new Date()),
          author: l.author || 'VisualLearn Team',
          content: Array.isArray(l.blocks) ? l.blocks : (Array.isArray(l.content) ? l.content : []),
          concepts: Array.isArray(l.concepts) ? l.concepts : [],
          practice: l.practice || { text: '', cta: 'Open exercise →' },
          quiz: Array.isArray(l.quiz) ? l.quiz : [],
          pdf_name: (l.pdf && l.pdf.name) || l.pdf_name || null,
          pdf_size: (l.pdf && l.pdf.size) || l.pdf_size || null,
          pdf_pages: (l.pdf && l.pdf.pages) || l.pdf_pages || null,
          pdf_url: (l.pdf && (l.pdf.url || l.pdf.path)) || l.pdf_url || l.pdf_path || null,
          status: l.status || 'published',
        }, { merge: true });
      });

      await batch.commit();
      await loadLessons();
    } catch (err) {
      console.error('[admin] seed error:', err);
      alert('Seed failed: ' + (err.message || err));
    } finally {
      seedBtn.disabled = false;
      seedBtn.textContent = 'Seed sample lessons';
    }
  }

  function updateStats(rows) {
    const totalEl = document.getElementById('stat-total');
    const pubEl   = document.getElementById('stat-published');
    const draftEl = document.getElementById('stat-drafts');
    const archEl  = document.getElementById('stat-archived');
    const totalSub   = document.getElementById('stat-total-sub');
    const pubSub     = document.getElementById('stat-published-sub');
    const draftSub   = document.getElementById('stat-drafts-sub');
    const archSub    = document.getElementById('stat-archived-sub');

    if (!rows) {
      [totalEl, pubEl, draftEl, archEl].forEach((el) => { if (el) el.textContent = '—'; });
      return;
    }
    const total = rows.length;
    const published = rows.filter((r) => r.status === 'published').length;
    const drafts    = rows.filter((r) => r.status === 'draft').length;
    const archived  = rows.filter((r) => r.status === 'archived').length;

    if (totalEl) totalEl.textContent = total;
    if (pubEl)   pubEl.textContent   = published;
    if (draftEl) draftEl.textContent = drafts;
    if (archEl)  archEl.textContent  = archived;

    if (totalSub)   totalSub.textContent = total === 1 ? '1 lesson' : (total + ' lessons');
    if (pubSub)     pubSub.textContent   = published === 1 ? '1 visible to students' : (published + ' visible to students');
    if (draftSub)   draftSub.textContent = drafts === 1 ? '1 not yet visible' : (drafts + ' not yet visible');
    if (archSub)    archSub.textContent  = archived === 1 ? '1 hidden' : (archived + ' hidden');
  }

  function setBanner(text, kind) {
    if (!banner) return;
    banner.textContent = text;
    banner.className = 'text-sm';
    banner.style.color = kind === 'danger'  ? 'var(--color-danger)'
                      : kind === 'success' ? 'var(--color-success)'
                      : 'var(--color-text-muted)';
  }

  function rowToAdmin(row) {
    return {
      id: row.id,
      title: row.title,
      module: row.module,
      difficulty: row.difficulty,
      duration: row.duration,
      author: row.author,
      updated: row.updated,
      status: row.status || 'published',
      content: row.content,
      concepts: row.concepts,
      practice: row.practice,
      quiz: row.quiz,
      pdf_name: row.pdf_name,
      pdf_size: row.pdf_size,
      pdf_pages: row.pdf_pages,
      pdf_url: row.pdf_url || row.pdf_path || null,
    };
  }

  /* ---------- Render table rows ---------- */
  function renderRows(rows) {
    tbody.innerHTML = '';
    if (!rows.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="text-muted text-center" style="padding:var(--space-5)">' +
        'No lessons match this filter. Click “+ New lesson” to add one.</td></tr>';
      return;
    }
    rows.forEach((row) => tbody.append(buildRow(row)));
  }

  function buildRow(row) {
    const tr = document.createElement('tr');
    tr.dataset.status = row.status;

    const tdTitle = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = row.title;
    tdTitle.append(strong);

    const tdModule = document.createElement('td');
    tdModule.textContent = row.module || '—';

    const tdStatus = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = 'badge ' + statusClass(row.status);
    badge.textContent = cap(row.status);
    tdStatus.append(badge);

    const tdUpdated = document.createElement('td');
    tdUpdated.textContent = row.updated || '—';

    const tdActions = document.createElement('td');
    tdActions.style.textAlign = 'right';
    const actions = document.createElement('div');
    actions.className = 'row-actions';
    actions.style.justifyContent = 'flex-end';
    const edit = iconBtn('✎', 'Edit');
    const del  = iconBtn('🗑', 'Delete', true);
    edit.addEventListener('click', () => openModal(row));
    del.addEventListener('click', () => deleteLesson(row));
    actions.append(edit, del);
    tdActions.append(actions);

    tr.append(tdTitle, tdModule, tdStatus, tdUpdated, tdActions);
    return tr;
  }

  function iconBtn(label, title, danger) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn' + (danger ? ' danger' : '');
    b.title = title;
    b.textContent = label;
    return b;
  }
  function statusClass(s) {
    if (s === 'published') return 'badge-success';
    if (s === 'draft')     return 'badge-warning';
    return '';
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /* ---------- Tabs: filter rows by status ---------- */
  function wireTabs() {
    const tabs = document.querySelectorAll('.tabs .tab');
    const map = { 'all lessons': 'all', 'published': 'published', 'drafts': 'draft', 'archived': 'archived' };
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const want = map[tab.textContent.trim().toLowerCase()];
        const filtered = want === 'all'
          ? lessonsCache
          : lessonsCache.filter((r) => r.status === want);
        renderRows(filtered);
      });
    });
  }

  /* ---------- Modal ---------- */
  let editingRow = null;

  function wireModal() {
    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('lesson-form').addEventListener('submit', saveLesson);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  }

  function openModal(row) {
    editingRow = row || null;
    const form = document.getElementById('lesson-form');
    form.reset();
    document.getElementById('modal-title').textContent = row ? 'Edit lesson' : 'New lesson';
    document.getElementById('f-id-input').value = row ? row.id : '';
    document.getElementById('f-id-input').readOnly = !!row;
    document.getElementById('f-title').value      = row ? row.title : '';
    document.getElementById('f-module').value     = row ? (row.module || '') : '';
    document.getElementById('f-difficulty').value = row ? (row.difficulty || '') : '';
    document.getElementById('f-duration').value   = row ? (row.duration || '') : '';
    document.getElementById('f-author').value     = row ? (row.author || '') : '';
    document.getElementById('f-status').value     = row ? row.status : 'published';
    document.getElementById('f-content').value    = row ? JSON.stringify(row.content || [], null, 2) : '[]';
    document.getElementById('f-concepts').value   = row ? JSON.stringify(row.concepts || [], null, 2) : '[]';
    document.getElementById('f-quiz').value       = row ? JSON.stringify(row.quiz || [], null, 2) : '[]';
    document.getElementById('f-pdf-url').value    = row ? (row.pdf_url || '') : '';
    document.getElementById('f-pdf-name').value   = row ? (row.pdf_name || '') : '';
    document.getElementById('f-pdf-size').value   = row ? (row.pdf_size || '') : '';
    document.getElementById('modal-msg').textContent = '';

    const pdfCurrent = document.getElementById('f-pdf-current');
    if (row && (row.pdf_url || row.pdf_name)) {
      pdfCurrent.textContent = 'Current PDF: ' + (row.pdf_name || row.pdf_url) +
        (row.pdf_size ? ' (' + row.pdf_size + ')' : '');
    } else {
      pdfCurrent.textContent = 'Paste a Google Drive link or a repo path like assets/pdfs/lesson.pdf.';
    }

    overlay.hidden = false;
  }

  function closeModal() {
    overlay.hidden = true;
    editingRow = null;
  }

  function inferPdfName(urlOrPath, title) {
    if (!urlOrPath) return null;
    try {
      const clean = urlOrPath.split('?')[0].split('#')[0];
      const last = clean.substring(clean.lastIndexOf('/') + 1);
      if (last && /\.pdf$/i.test(last)) return decodeURIComponent(last);
    } catch (_) { /* ignore */ }
    return title ? (title + '.pdf') : 'Lesson Notes.pdf';
  }

  async function saveLesson(e) {
    e.preventDefault();
    const msg     = document.getElementById('modal-msg');
    const saveBtn = document.getElementById('modal-save');

    msg.style.color = 'var(--color-text-muted)';
    msg.textContent = 'Saving…';
    saveBtn.disabled = true;

    try {
      const id     = document.getElementById('f-id-input').value.trim();
      const title  = document.getElementById('f-title').value.trim();
      const module = document.getElementById('f-module').value.trim();
      const difficulty = document.getElementById('f-difficulty').value.trim();
      const duration = document.getElementById('f-duration').value.trim();
      const author = document.getElementById('f-author').value.trim();
      const status = document.getElementById('f-status').value;

      if (!id)    throw new Error('ID is required.');
      if (!title) throw new Error('Title is required.');

      let content, concepts, quiz;
      try {
        content  = JSON.parse(document.getElementById('f-content').value || '[]');
        concepts = JSON.parse(document.getElementById('f-concepts').value || '[]');
        quiz     = JSON.parse(document.getElementById('f-quiz').value || '[]');
      } catch (parseErr) {
        throw new Error('Content, Concepts, and Quiz must be valid JSON: ' + (parseErr.message || 'parse error'));
      }

      const pdf_url  = document.getElementById('f-pdf-url').value.trim() || null;
      const pdfNameInput = document.getElementById('f-pdf-name').value.trim();
      const pdfSizeInput = document.getElementById('f-pdf-size').value.trim();

      const pdf_name  = pdf_url ? (pdfNameInput || inferPdfName(pdf_url, title)) : (pdfNameInput || null);
      const pdf_size  = pdfSizeInput || (editingRow ? editingRow.pdf_size : null) || null;
      const pdf_pages = editingRow ? editingRow.pdf_pages : null;

      const row = {
        id, title, module, difficulty, duration, author, status,
        content, concepts,
        pdf_name, pdf_size, pdf_pages, pdf_url,
        practice: editingRow ? editingRow.practice : { text: '', cta: 'Open exercise →' },
        quiz,
        updated: formatMonthYear(new Date()),
      };

      await fbDb.collection('lessons').doc(id).set(row, { merge: true });

      msg.style.color = 'var(--color-success)';
      msg.textContent = 'Saved.';
      saveBtn.disabled = false;
      setTimeout(() => {
        closeModal();
        loadLessons();
      }, 500);
    } catch (err) {
      console.error('[admin] save error:', err);
      msg.style.color = 'var(--color-danger)';
      msg.textContent = err.message || 'Save failed.';
      saveBtn.disabled = false;
    }
  }

  async function deleteLesson(row) {
    if (!confirm('Delete "' + row.title + '"? This cannot be undone.')) return;
    try {
      await fbDb.collection('lessons').doc(row.id).delete();
      await loadLessons();
    } catch (err) {
      console.error('[admin] delete error:', err);
      alert('Delete failed: ' + (err.message || err));
    }
  }

  /* ---------- Small helpers ---------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function formatMonthYear(d) {
    return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }
})();
