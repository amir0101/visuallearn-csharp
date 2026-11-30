/* =========================================================
   admin.js — Phase 5: fully dynamic dashboard
   ---------------------------------------------------------
   - Shows real counts (total / published / drafts / archived).
   - Renders the lesson table from Supabase (no hardcoded rows).
   - Tabs actually filter by status.
   - PDF upload to Supabase Storage (bucket: lesson-pdfs) tied
     to the lesson.
   ========================================================= */

(function () {
  const tbody   = document.getElementById('lessons-tbody');
  const banner  = document.getElementById('admin-banner');
  const overlay = document.getElementById('lesson-modal');

  // ---- If Supabase isn't configured, show a static warning and stop ----
  if (!sb) {
    if (banner) {
      banner.textContent =
        'Supabase not configured — add your keys in js/config.js ' +
        'and run sql/setup.sql to enable the live dashboard.';
      banner.style.color = 'var(--color-warning)';
    }
    wireTabs();
    return;
  }

  Auth.requireAdmin().then((ok) => { if (ok) initDashboard(); });

  let lessonsCache = [];

  async function initDashboard() {
    document.getElementById('add-lesson').addEventListener('click', () => openModal(null));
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
      const { data, error } = await sb.from('lessons').select('*').order('module,title');
      if (error) throw error;
      lessonsCache = data.map(rowToAdmin);
      renderRows(lessonsCache);
      updateStats(lessonsCache);
      setBanner('Connected to Supabase. ' + lessonsCache.length + ' lesson(s) in the database.', 'muted');
    } catch (err) {
      console.error('[admin] loadLessons error:', err);
      tbody.innerHTML =
        '<tr><td colspan="5"><div class="table-error">' +
        '<strong>Could not load lessons.</strong><br>' +
        '<span class="text-sm">' + escapeHtml(err.message || String(err)) + '</span>' +
        '</div></td></tr>';
      setBanner('Could not reach Supabase — check your connection.', 'danger');
      updateStats(null);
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
      pdf_path: row.pdf_path,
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
    document.getElementById('modal-msg').textContent = '';

    const pdfCurrent = document.getElementById('f-pdf-current');
    if (row && row.pdf_name) {
      pdfCurrent.textContent = 'Current PDF: ' + row.pdf_name +
        (row.pdf_size ? ' (' + row.pdf_size + ')' : '');
    } else {
      pdfCurrent.textContent = 'No PDF attached yet.';
    }

    overlay.hidden = false;
  }

  function closeModal() {
    overlay.hidden = true;
    editingRow = null;
    document.getElementById('f-pdf').value = '';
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

      let content, concepts;
      try {
        content  = JSON.parse(document.getElementById('f-content').value || '[]');
        concepts = JSON.parse(document.getElementById('f-concepts').value || '[]');
      } catch (parseErr) {
        throw new Error('Content and Concepts must be valid JSON: ' + (parseErr.message || 'parse error'));
      }

      // ---- Optional PDF upload ----
      const pdfInput = document.getElementById('f-pdf');
      let pdf_name = editingRow ? editingRow.pdf_name : null;
      let pdf_size = editingRow ? editingRow.pdf_size : null;
      let pdf_pages = editingRow ? editingRow.pdf_pages : null;
      let pdf_path = editingRow ? editingRow.pdf_path : null;

      if (pdfInput && pdfInput.files && pdfInput.files[0]) {
        const file = pdfInput.files[0];
        if (file.type !== 'application/pdf') {
          throw new Error('Only PDF files are accepted.');
        }
        msg.textContent = 'Uploading PDF…';
        const path = 'pdfs/' + id + '/' + file.name;
        const { error: uploadErr } = await sb.storage
          .from('lesson-pdfs')
          .upload(path, file, { upsert: true, contentType: 'application/pdf' });
        if (uploadErr) {
          // If bucket doesn't exist yet, give a friendly message.
          if (/bucket.*not found/i.test(uploadErr.message)) {
            throw new Error('Storage bucket "lesson-pdfs" doesn\'t exist yet. Create it in Supabase → Storage → New bucket (public), then retry.');
          }
          throw uploadErr;
        }
        pdf_name = file.name;
        pdf_size = humanSize(file.size);
        pdf_pages = null; // we can't easily count PDF pages client-side; leave null
        pdf_path = path;
      }

      const row = {
        id, title, module, difficulty, duration, author, status,
        content, concepts,
        pdf_name, pdf_size, pdf_pages, pdf_path,
        // Reset fields we don't expose in the editor on create
        practice: editingRow ? editingRow.practice : { text: '', cta: 'Open exercise →' },
        quiz: editingRow ? editingRow.quiz : [],
        updated: formatMonthYear(new Date()),
      };

      const { error } = await sb.from('lessons').upsert(row);
      if (error) throw error;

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
      const { error } = await sb.from('lessons').delete().eq('id', row.id);
      if (error) throw error;
      // Also delete the PDF from storage if one exists (best effort)
      if (row.pdf_path) {
        try { await sb.storage.from('lesson-pdfs').remove([row.pdf_path]); } catch (_) { /* ignore */ }
      }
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
  function humanSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
    return (bytes/1024/1024).toFixed(1) + ' MB';
  }
  function formatMonthYear(d) {
    return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }
})();
