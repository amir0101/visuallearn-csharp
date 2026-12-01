/* =========================================================
   notes.js — Dynamic notes/resources page (Firebase + JSON fallback)
   ---------------------------------------------------------
   - Fetches published lessons from Cloud Firestore (falls back to
     data/lessons.json).
   - Groups them by module in the sidebar.
   - Renders a downloadable PDF card per lesson that has an
     attached PDF URL/path (or a "No PDF yet" card otherwise).
   - Live search filters cards by title/module.
   - Clicking a module in the sidebar filters to that module.
   ========================================================= */

(function () {
  const sidebar   = document.getElementById('module-list');
  const grid      = document.getElementById('notes-grid');
  const statusEl  = document.getElementById('notes-status');
  const emptyEl   = document.getElementById('notes-empty');
  const titleEl   = document.getElementById('module-title');
  const subtitleEl = document.getElementById('module-subtitle');
  const search    = document.getElementById('notes-search');

  let allLessons = [];
  let activeModule = 'all';

  // Helper to get a download URL for a PDF link or relative repo path
  function pdfUrl(pdfPathOrUrl) {
    if (!pdfPathOrUrl) return null;
    const trimmed = String(pdfPathOrUrl).trim();
    return trimmed || null;
  }

  function formatRow(row) {
    const pdfRef = row.pdf_url || row.pdf_path || (row.pdf && (row.pdf.url || row.pdf.path)) || null;
    return {
      id: row.id,
      title: row.title,
      module: row.module || 'Other',
      difficulty: row.difficulty,
      duration: row.duration,
      author: row.author,
      updated: row.updated,
      pdf_name: row.pdf_name || (row.pdf && row.pdf.name) || null,
      pdf_size: row.pdf_size || (row.pdf && row.pdf.size) || null,
      pdf_pages: row.pdf_pages || (row.pdf && row.pdf.pages) || null,
      pdf_path: pdfRef,
      pdf_url: pdfUrl(pdfRef),
    };
  }

  function showStatus(kind, html) {
    emptyEl.hidden = true;
    grid.hidden = true;
    statusEl.hidden = false;
    statusEl.className = 'lesson-status' + (kind ? ' lesson-status--' + kind : '');
    statusEl.innerHTML = html;
  }
  function showGrid() {
    statusEl.hidden = true;
    emptyEl.hidden = true;
    grid.hidden = false;
  }
  function showEmpty(html) {
    statusEl.hidden = true;
    grid.hidden = true;
    emptyEl.hidden = false;
    emptyEl.innerHTML = html;
  }

  function moduleBadgeClass(module) {
    if (/Module 1|Fundamental|Beginner/i.test(module)) return 'badge-primary';
    if (/Module 2|Core/i.test(module))                return 'badge-accent';
    if (/Advanced|Module 4|Module 5/i.test(module))   return 'badge-warning';
    return '';
  }

  function buildCard(lesson) {
    // If no PDF, show a "coming soon" card that links to the lesson
    const card = document.createElement('a');
    card.className = 'card card-hover';
    card.style.textDecoration = 'none';
    card.dataset.title  = lesson.title.toLowerCase();
    card.dataset.module = lesson.module.toLowerCase();

    const res = document.createElement('div');
    res.className = 'resource-card';
    res.style.marginBottom = 'var(--space-3)';

    const ico = document.createElement('div');
    ico.className = 'file-ico';
    const info = document.createElement('div');
    const title = document.createElement('div');
    title.style.fontWeight = '600';
    const meta = document.createElement('div');
    meta.className = 'text-xs text-muted';

    if (lesson.pdf_url && lesson.pdf_name) {
      card.href = lesson.pdf_url;
      card.target = '_blank';
      card.rel = 'noopener';
      card.download = lesson.pdf_name;
      ico.textContent = 'PDF';
      title.textContent = lesson.pdf_name.replace(/\.pdf$/i, '');
      meta.textContent = [lesson.pdf_size, lesson.pdf_pages].filter(Boolean).join(' · ');
    } else {
      card.href = 'lesson.html?id=' + lesson.id;
      ico.textContent = '📖';
      ico.style.background = '#e0f2fe';
      ico.style.color = '#0369a1';
      title.textContent = lesson.title;
      meta.textContent = lesson.duration ? ('Lesson · ' + lesson.duration) : 'Lesson';
    }
    info.append(title, meta);
    res.append(ico, info);

    const badge = document.createElement('span');
    badge.className = 'badge ' + moduleBadgeClass(lesson.module);
    badge.textContent = lesson.module;

    card.append(res, badge);
    return card;
  }

  function renderSidebar(groups) {
    sidebar.innerHTML = '';

    // "All" entry
    const allGroup = document.createElement('div');
    allGroup.className = 'notes-group';
    const allHead = document.createElement('h4');
    allHead.textContent = 'All';
    allGroup.append(allHead);
    const allLink = document.createElement('a');
    allLink.href = '#';
    allLink.textContent = 'All lessons (' + allLessons.length + ')';
    allLink.classList.toggle('active', activeModule === 'all');
    allLink.addEventListener('click', (e) => {
      e.preventDefault();
      setActiveModule('all');
    });
    allGroup.append(allLink);
    sidebar.append(allGroup);

    // Group per module
    const moduleNames = Object.keys(groups).sort();
    moduleNames.forEach((mod) => {
      const wrap = document.createElement('div');
      wrap.className = 'notes-group';
      const h = document.createElement('h4');
      h.textContent = mod;
      wrap.append(h);
      groups[mod].forEach((lesson) => {
        const a = document.createElement('a');
        a.href = '#';
        a.textContent = lesson.title;
        a.classList.toggle('active', activeModule === mod);
        a.addEventListener('click', (e) => {
          e.preventDefault();
          setActiveModule(mod);
        });
        wrap.append(a);
      });
      sidebar.append(wrap);
    });
  }

  function setActiveModule(mod) {
    activeModule = mod;
    titleEl.textContent = mod === 'all' ? 'All Notes & Resources' : mod;
    subtitleEl.textContent = mod === 'all'
      ? 'Download PDFs for every lesson.'
      : 'Resources for ' + mod + '.';
    renderGrid();
    renderSidebar(groupByModule(allLessons));
  }

  function groupByModule(lessons) {
    const groups = {};
    lessons.forEach((l) => {
      const m = l.module || 'Other';
      if (!groups[m]) groups[m] = [];
      groups[m].push(l);
    });
    return groups;
  }

  function renderGrid() {
    const query = (search.value || '').trim().toLowerCase();
    const cards = allLessons
      .filter((l) => activeModule === 'all' || l.module === activeModule)
      .filter((l) => !query || l.title.toLowerCase().includes(query) || l.module.toLowerCase().includes(query))
      .map(buildCard);

    grid.innerHTML = '';
    if (!cards.length) {
      if (query) {
        showEmpty('<strong>No resources match your search.</strong><br><span class="text-sm">Try a different keyword.</span>');
      } else {
        showEmpty('<strong>No PDFs uploaded yet for ' + (activeModule === 'all' ? 'any module' : activeModule) + '.</strong><br><span class="text-sm">Admins can attach a PDF from the lesson editor.</span>');
      }
      return;
    }
    cards.forEach((c) => grid.append(c));
    showGrid();
  }

  async function load() {
    showStatus('', '<span class="spinner-inline"></span> Loading resources…');
    try {
      let lessons;
      if (fbDb) {
        try {
          const snap = await fbDb
            .collection('lessons')
            .where('status', '==', 'published')
            .get();
          if (snap.empty) {
            throw new Error('No published lessons in Firestore yet.');
          }
          const rows = snap.docs
            .map((doc) => Object.assign({ id: doc.id }, doc.data()))
            .sort((a, b) =>
              String(a.module || '').localeCompare(String(b.module || '')) ||
              String(a.title || '').localeCompare(String(b.title || ''))
            );
          lessons = rows.map(formatRow);
        } catch (liveErr) {
          console.warn('[notes] Firebase failed, falling back to local JSON:', liveErr);
          const res = await fetch('data/lessons.json');
          if (!res.ok) throw new Error('Failed to load local lessons.json');
          const json = await res.json();
          lessons = json.lessons.map(formatRow);
        }
      } else {
        const res = await fetch('data/lessons.json');
        if (!res.ok) throw new Error('Failed to load lessons.json');
        const json = await res.json();
        lessons = json.lessons.map(formatRow);
      }

      allLessons = lessons;
      if (!allLessons.length) {
        showEmpty('<strong>No lessons yet.</strong><br><span class="text-sm">Add lessons from the Admin dashboard.</span>');
        renderSidebar({});
        return;
      }
      renderSidebar(groupByModule(allLessons));
      setActiveModule('all');
    } catch (err) {
      console.error('[notes] load error:', err);
      showStatus('error',
        '<strong>Could not load resources.</strong><br>' +
        '<span class="text-sm">' + escapeHtml(err.message || String(err)) + '</span>'
      );
    }
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  if (search) {
    search.addEventListener('input', renderGrid);
  }

  load();
})();
