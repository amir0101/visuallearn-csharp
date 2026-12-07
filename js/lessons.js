/* =========================================================
   lessons.js — Data-driven lesson rendering (Firebase + JSON fallback)
   ---------------------------------------------------------
   - Reads ?id= from the URL.
   - Loads the lesson from Cloud Firestore if configured (`fbDb` is set),
     otherwise falls back to data/lessons.json.
   - Shows a loading spinner while fetching.
   - Renders content, key concepts, PDF card, practice card,
     prev/next nav, and an interactive quiz (real
     grading with green/red feedback + score).
   ========================================================= */

/* ---- 1) URL helpers ---- */
function getLessonId() {
  const params = new URLSearchParams(window.location.search);
  return params.get('id');
}

/* ---- 2) Row → lesson shape ---- */
function pdfPublicUrl(pdfPathOrUrl) {
  if (!pdfPathOrUrl) return null;
  const trimmed = String(pdfPathOrUrl).trim();
  return trimmed || null;
}

function rowToLesson(row) {
  const pdfRef = row.pdf_url || row.pdf_path || (row.pdf && (row.pdf.url || row.pdf.path)) || null;
  return {
    id: row.id,
    title: row.title,
    module: row.module,
    difficulty: row.difficulty,
    duration: row.duration,
    updated: row.updated,
    author: row.author,
    blocks: Array.isArray(row.content) ? row.content : (Array.isArray(row.blocks) ? row.blocks : []),
    concepts: Array.isArray(row.concepts) ? row.concepts : [],
    practice: row.practice || { text: '', cta: 'Open exercise →' },
    quiz: Array.isArray(row.quiz) ? row.quiz : [],
    pdf: {
      name: row.pdf_name || (row.pdf && row.pdf.name) || null,
      size: row.pdf_size || (row.pdf && row.pdf.size) || null,
      pages: row.pdf_pages || (row.pdf && row.pdf.pages) || null,
      path: pdfRef,
    },
    pdfUrl: pdfPublicUrl(pdfRef),
  };
}

/* ---- 3) Content blocks ---- */
function formatInlineText(text) {
  return escapeHtml(text == null ? '' : String(text))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\r?\n/g, '<br />');
}

function resolveImageUrl(src) {
  const raw = String(src || '').trim();
  if (!raw || /^PASTE_DRIVE_LINK/i.test(raw)) {
    return { isPlaceholder: true, label: raw || 'Missing image URL' };
  }
  // Convert Google Drive share links:
  // - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  // - https://drive.google.com/open?id=FILE_ID
  // - https://drive.google.com/uc?id=FILE_ID&export=view
  const fileMatch = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return { isPlaceholder: false, url: 'https://lh3.googleusercontent.com/d/' + fileMatch[1] };
  }
  const idMatch = raw.match(/drive\.google\.com\/(?:open|uc)\?[^#]*[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return { isPlaceholder: false, url: 'https://lh3.googleusercontent.com/d/' + idMatch[1] };
  }
  return { isPlaceholder: false, url: raw };
}

function buildImageBlock(block) {
  const figure = document.createElement('figure');
  figure.className = 'lesson-figure';

  const resolved = resolveImageUrl(block.src);
  if (resolved.isPlaceholder) {
    const box = document.createElement('div');
    box.className = 'lesson-image-placeholder';
    const title = document.createElement('strong');
    title.textContent = '📷 Screenshot Placeholder: ' + resolved.label;
    const alt = document.createElement('span');
    alt.textContent = block.alt || 'Add a Google Drive share link for this step.';
    box.append(title, alt);
    figure.append(box);
  } else {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.alt = block.alt || block.caption || 'Lesson screenshot';
    img.addEventListener('error', () => {
      const errBox = document.createElement('div');
      errBox.className = 'lesson-image-placeholder';
      errBox.innerHTML = '<strong>⚠️ Image could not be loaded</strong><span>Make sure the Google Drive file is shared as “Anyone with the link”.</span>';
      img.replaceWith(errBox);
    });
    img.src = resolved.url;
    figure.append(img);
  }

  if (block.caption) {
    const cap = document.createElement('figcaption');
    cap.className = 'lesson-caption';
    cap.innerHTML = formatInlineText(block.caption);
    figure.append(cap);
  }

  return figure;
}

function buildBlock(block) {
  if (block.type === 'heading') {
    const h = document.createElement('h2');
    h.textContent = block.text;
    return h;
  }
  if (block.type === 'paragraph') {
    const card = document.createElement('div');
    card.className = 'lesson-card';
    const p = document.createElement('p');
    p.innerHTML = formatInlineText(block.text);
    card.append(p);
    return card;
  }
  if (block.type === 'code') {
    return buildCodeBlock(block.lang, block.code);
  }
  if (block.type === 'image') {
    return buildImageBlock(block);
  }
  return document.createComment('unknown block type: ' + block.type);
}

function buildCodeBlock(lang, code) {
  const wrap = document.createElement('div');
  wrap.className = 'code-block';

  const head = document.createElement('div');
  head.className = 'code-head';

  const langSpan = document.createElement('span');
  langSpan.className = 'lang';
  langSpan.textContent = lang || 'code';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-btn';
  btn.textContent = '⧉ copy';
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      btn.textContent = '✓ copied';
      setTimeout(() => (btn.textContent = '⧉ copy'), 1500);
    } catch {
      btn.textContent = 'copy failed';
    }
  });

  head.append(langSpan, btn);

  const pre = document.createElement('pre');
  pre.textContent = code;

  wrap.append(head, pre);
  return wrap;
}

/* ---- 4) Quiz card — Phase 5: real grading ---- */
function buildQuiz(quiz) {
  const card = document.createElement('div');
  card.id = 'lesson-quiz-section';
  card.className = 'card quiz-card';

  if (!quiz || !quiz.length) {
    // No quiz for this lesson — show a friendly note.
    const empty = document.createElement('p');
    empty.className = 'text-muted';
    empty.textContent = 'No quiz for this lesson yet.';
    card.append(empty);
    return card;
  }

  const badge = document.createElement('span');
  badge.className = 'badge badge-warning';
  badge.textContent = 'Quiz';

  const title = document.createElement('h3');
  title.style.marginTop = 'var(--space-2)';
  title.textContent = 'Check your understanding';

  const intro = document.createElement('p');
  intro.className = 'text-sm text-muted';
  intro.textContent = 'Pick one answer per question, then submit to see your score.';

  card.append(badge, title, intro);

  // Holds a reference to the correct answer index for each question,
  // keyed by question index (qi).
  const correctAnswers = [];

  quiz.forEach((item, qi) => {
    correctAnswers[qi] = item.answer;

    const q = document.createElement('div');
    q.className = 'quiz-q';
    q.dataset.qi = String(qi);

    const qText = document.createElement('p');
    qText.textContent = (qi + 1) + '. ' + item.q;
    q.append(qText);

    item.options.forEach((opt, oi) => {
      const label = document.createElement('label');
      label.className = 'quiz-option';
      label.dataset.qi = String(qi);
      label.dataset.oi = String(oi);

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'q' + qi;
      radio.value = String(oi);

      label.append(radio, document.createTextNode(' ' + opt));
      q.append(label);
    });

    card.append(q);
  });

  // Result banner (hidden until submit)
  const result = document.createElement('div');
  result.id = 'quiz-result';
  result.className = 'quiz-result';
  result.hidden = true;
  card.append(result);

  // Submit button
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:var(--space-2);margin-top:var(--space-4);align-items:center;flex-wrap:wrap;';

  const submit = document.createElement('button');
  submit.type = 'button';
  submit.className = 'btn btn-primary btn-sm';
  submit.textContent = 'Submit answers';

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'btn btn-ghost btn-sm';
  reset.textContent = 'Try again';
  reset.hidden = true;

  function gradeQuiz() {
    const total = quiz.length;
    let answered = 0;

    quiz.forEach((item, qi) => {
      if (card.querySelector('input[name="q' + qi + '"]:checked')) answered++;
    });

    if (answered < total) {
      result.hidden = false;
      result.className = 'quiz-result quiz-result--warn';
      result.innerHTML = '<strong>📖 You answered ' + answered + ' of ' + total +
        ' questions.</strong><br><span class="text-sm">Pick an answer for every question before submitting.</span>';
      submit.hidden = false;
      reset.hidden = true;
      result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    let score = 0;

    quiz.forEach((item, qi) => {
      const picked = card.querySelector('input[name="q' + qi + '"]:checked');
      const qDiv = card.querySelector('.quiz-q[data-qi="' + qi + '"]');
      // Clear previous marks
      qDiv.querySelectorAll('.quiz-option').forEach((opt) => {
        opt.classList.remove('is-correct', 'is-wrong');
      });
      const feedback = qDiv.querySelector('.quiz-feedback');
      if (feedback) feedback.remove();

      const chosen = parseInt(picked.value, 10);
      const correct = correctAnswers[qi];

      // Highlight all options: correct=green, chosen-wrong=red
      qDiv.querySelectorAll('.quiz-option').forEach((opt) => {
        const oi = parseInt(opt.dataset.oi, 10);
        if (oi === correct) opt.classList.add('is-correct');
        else if (oi === chosen && chosen !== correct) opt.classList.add('is-wrong');
      });

      if (chosen === correct) score++;

      // Small text feedback below the question
      const fb = document.createElement('p');
      fb.className = 'quiz-feedback text-sm';
      fb.style.marginTop = '4px';
      if (chosen === correct) {
        fb.textContent = '✓ Correct!';
        fb.style.color = 'var(--color-success)';
      } else {
        fb.textContent = '✗ Not quite — the correct answer is highlighted in green.';
        fb.style.color = 'var(--color-danger)';
      }
      qDiv.append(fb);
    });

    // Show the score banner
    result.hidden = false;
    const pct = Math.round((score / total) * 100);

    let emoji = '📖';
    if (pct === 100) emoji = '🏆';
    else if (pct >= 60) emoji = '👍';

    result.className = pct === 100 ? 'quiz-result quiz-result--good'
                   : pct >= 60  ? 'quiz-result quiz-result--warn'
                                : 'quiz-result quiz-result--bad';
    result.innerHTML = '<strong>' + emoji + ' Your score: ' + score + ' / ' + total +
      ' (' + pct + '%)</strong><br><span class="text-sm">' +
      (pct === 100 ? 'Perfect! You nailed it.'
       : pct >= 60  ? 'Nice work — review the questions you missed.'
                    : 'Take another look at the lesson and try again.') +
      '</span>';

    submit.hidden = true;
    reset.hidden = false;

    // Scroll the result into view so the user sees feedback right away
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function resetQuiz() {
    card.querySelectorAll('input[type=radio]').forEach((r) => { r.checked = false; });
    card.querySelectorAll('.quiz-option').forEach((o) => {
      o.classList.remove('is-correct', 'is-wrong');
    });
    card.querySelectorAll('.quiz-feedback').forEach((n) => n.remove());
    result.hidden = true;
    result.textContent = '';
    submit.hidden = false;
    reset.hidden = true;
  }

  submit.addEventListener('click', gradeQuiz);
  reset.addEventListener('click', resetQuiz);

  actions.append(submit, reset);
  card.append(actions);
  return card;
}

/* ---- 5) Prev/next nav ---- */
function buildNavLink(lesson, direction) {
  const a = document.createElement('a');
  a.href = 'lesson.html?id=' + lesson.id;
  a.className = direction;

  const dir = document.createElement('span');
  dir.className = 'dir';
  dir.textContent = direction === 'prev' ? '← Previous' : 'Next →';

  const ttl = document.createElement('span');
  ttl.className = 'ttl';
  ttl.textContent = lesson.title;

  a.append(dir, ttl);
  return a;
}

/* ---- 6) Small helper: show a status banner in the content area ---- */
function showStatus(kind, html) {
  const content = document.getElementById('lesson-content');
  if (!content) return;
  const banner = document.createElement('div');
  banner.className = 'lesson-status lesson-status--' + kind;
  banner.innerHTML = html;
  content.innerHTML = '';
  content.append(banner);
}

/* ---- 6b) Left curriculum sidebar & top Previous/Quiz/Next bar ---- */
function renderTopActions(lesson, allLessons) {
  const wrap = document.getElementById('lesson-top-actions');
  if (!wrap) return;
  wrap.innerHTML = '';

  const index = allLessons.findIndex((l) => l.id === lesson.id);
  const prev = index > 0 ? allLessons[index - 1] : null;
  const next = index >= 0 && index < allLessons.length - 1 ? allLessons[index + 1] : null;

  if (prev) {
    const prevLink = document.createElement('a');
    prevLink.href = 'lesson.html?id=' + encodeURIComponent(prev.id);
    prevLink.className = 'btn btn-outline btn-sm';
    prevLink.textContent = '‹ Previous';
    wrap.append(prevLink);
  } else {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn-outline btn-sm btn-disabled';
    prevBtn.disabled = true;
    prevBtn.textContent = '‹ Previous';
    wrap.append(prevBtn);
  }

  const right = document.createElement('div');
  right.className = 'lesson-top-actions-right';

  const quizBtn = document.createElement('button');
  quizBtn.type = 'button';
  quizBtn.className = 'btn btn-outline btn-sm';
  quizBtn.textContent = 'Quiz';
  quizBtn.addEventListener('click', () => {
    const quizEl = document.getElementById('lesson-quiz-section');
    if (quizEl) quizEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  right.append(quizBtn);

  if (next) {
    const nextLink = document.createElement('a');
    nextLink.href = 'lesson.html?id=' + encodeURIComponent(next.id);
    nextLink.className = 'btn btn-primary btn-sm';
    nextLink.textContent = 'Next ›';
    right.append(nextLink);
  } else {
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn btn-primary btn-sm btn-disabled';
    nextBtn.disabled = true;
    nextBtn.textContent = 'Next ›';
    right.append(nextBtn);
  }

  wrap.append(right);
}

function initCurriculumDrawer() {
  const sidebar = document.getElementById('lesson-curriculum');
  const toggle = document.getElementById('curriculum-toggle');
  const closeBtn = document.getElementById('curriculum-close');
  const backdrop = document.getElementById('curriculum-backdrop');
  if (!sidebar || !toggle || sidebar.dataset.drawerBound === '1') return;
  sidebar.dataset.drawerBound = '1';

  function setOpen(open) {
    sidebar.classList.toggle('is-open', open);
    if (backdrop) {
      backdrop.hidden = !open;
      backdrop.classList.toggle('is-open', open);
    }
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('is-open')));
  if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));
  if (backdrop) backdrop.addEventListener('click', () => setOpen(false));
}

function renderCurriculum(lesson, allLessons) {
  const listEl = document.getElementById('curriculum-list');
  const searchEl = document.getElementById('curriculum-search');
  if (!listEl) return;

  initCurriculumDrawer();

  // Group lessons by module while preserving order of appearance
  const groups = [];
  const byModule = new Map();
  allLessons.forEach((item, idx) => {
    const modName = (item.module || 'General').trim();
    if (!byModule.has(modName)) {
      const group = { name: modName, items: [] };
      byModule.set(modName, group);
      groups.push(group);
    }
    byModule.get(modName).items.push({ item, idx });
  });

  const activeIdx = allLessons.findIndex((l) => l.id === lesson.id);

  function draw(filterText) {
    const q = (filterText || '').trim().toLowerCase();
    listEl.innerHTML = '';

    groups.forEach((group) => {
      const visible = group.items.filter(({ item }) =>
        !q || (item.title || '').toLowerCase().includes(q) || group.name.toLowerCase().includes(q)
      );
      if (!visible.length) return;

      const wrap = document.createElement('div');
      wrap.className = 'curriculum-group';

      const header = document.createElement('div');
      header.className = 'curriculum-group-header';
      header.textContent = group.name;

      const itemsWrap = document.createElement('div');
      itemsWrap.className = 'curriculum-group-items';

      visible.forEach(({ item, idx }) => {
        const a = document.createElement('a');
        a.href = 'lesson.html?id=' + encodeURIComponent(item.id);
        const isActive = item.id === lesson.id;
        const isDone = activeIdx >= 0 && idx < activeIdx;
        a.className = 'curriculum-item' + (isActive ? ' active' : '') + (isDone ? ' is-done' : '');

        const left = document.createElement('span');
        left.className = 'curriculum-item-left';

        const dot = document.createElement('span');
        dot.className = 'item-dot';
        dot.textContent = isDone ? '✓' : '•';

        const titleSpan = document.createElement('span');
        titleSpan.textContent = item.title;

        left.append(dot, titleSpan);
        a.append(left);

        if (isActive) {
          const arrow = document.createElement('span');
          arrow.className = 'item-arrow';
          arrow.textContent = '→';
          a.append(arrow);
        }

        itemsWrap.append(a);
      });

      wrap.append(header, itemsWrap);
      listEl.append(wrap);
    });

    if (!listEl.children.length) {
      const empty = document.createElement('p');
      empty.className = 'text-sm text-muted';
      empty.style.padding = 'var(--space-3)';
      empty.textContent = 'No matching lessons.';
      listEl.append(empty);
    }

    const activeEl = listEl.querySelector('.curriculum-item.active');
    if (activeEl && !q) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }

  if (searchEl && searchEl.dataset.bound !== '1') {
    searchEl.dataset.bound = '1';
    searchEl.addEventListener('input', () => draw(searchEl.value));
  }

  draw(searchEl ? searchEl.value : '');
}

/* ---- 7) Fill the page with a lesson ---- */
function renderLesson(lesson, allLessons) {
  renderTopActions(lesson, allLessons);
  renderCurriculum(lesson, allLessons);

  document.getElementById('breadcrumb-title').textContent = lesson.title;
  document.getElementById('lesson-title').textContent = lesson.title;

  // Tags
  const tags = document.getElementById('lesson-tags');
  tags.innerHTML = '';
  [['badge-primary', lesson.difficulty], ['', lesson.duration], ['', lesson.module]]
    .forEach(([cls, txt]) => {
      if (!txt) return;
      const b = document.createElement('span');
      b.className = 'badge ' + cls;
      b.textContent = txt;
      tags.append(b);
    });

  // Byline (author initials + updated date)
  const byline = document.getElementById('lesson-byline');
  byline.innerHTML = '';
  if (lesson.author) {
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = lesson.author.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    byline.append(avatar, document.createTextNode(' ' + lesson.author + (lesson.updated ? ' · Updated ' + lesson.updated : '')));
  }

  // Main content blocks
  const content = document.getElementById('lesson-content');
  content.innerHTML = '';
  lesson.blocks.forEach((block) => content.append(buildBlock(block)));

  // Quiz card (no Practice card — removed per user request)
  content.append(buildQuiz(lesson.quiz));

  // Key concepts sidebar
  const list = document.getElementById('concept-list');
  list.innerHTML = '';
  if (lesson.concepts && lesson.concepts.length) {
    lesson.concepts.forEach((c) => {
      const li = document.createElement('li');
      const tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = '✓';
      li.append(tick, document.createTextNode(' ' + c));
      list.append(li);
    });
  } else {
    const li = document.createElement('li');
    li.className = 'text-muted text-sm';
    li.textContent = 'No key concepts listed for this lesson.';
    list.append(li);
  }

  // PDF card
  const pdfName = document.getElementById('pdf-name');
  const pdfMeta = document.getElementById('pdf-meta');
  const pdfLink = document.getElementById('pdf-link');
  if (lesson.pdf && lesson.pdf.name && lesson.pdfUrl) {
    pdfName.textContent = lesson.pdf.name;
    pdfMeta.textContent = [lesson.pdf.size, lesson.pdf.pages].filter(Boolean).join(' · ');
    pdfLink.href = lesson.pdfUrl;
    pdfLink.target = '_blank';
    pdfLink.rel = 'noopener';
    pdfLink.classList.remove('btn-disabled');
    pdfLink.removeAttribute('aria-disabled');
    pdfLink.onclick = null;
  } else {
    pdfName.textContent = 'PDF coming soon';
    pdfMeta.textContent = lesson.pdf && lesson.pdf.name ? '(upload not available yet)' : '';
    pdfLink.href = '#';
    pdfLink.removeAttribute('target');
    pdfLink.classList.add('btn-disabled');
    pdfLink.setAttribute('aria-disabled', 'true');
    pdfLink.onclick = (e) => e.preventDefault();
  }

  // Progress bar + prev/next nav
  const index = allLessons.findIndex((l) => l.id === lesson.id);
  const total = allLessons.length;
  if (index >= 0 && total > 0) {
    const percent = Math.round(((index + 1) / total) * 100);
    document.getElementById('progress-label').textContent =
      (lesson.module || '') + ' · Lesson ' + (index + 1) + ' of ' + total;
    document.getElementById('progress-bar').style.width = percent + '%';

    const nav = document.getElementById('lesson-nav');
    nav.innerHTML = '';
    const prev = allLessons[index - 1];
    const next = allLessons[index + 1];
    nav.append(prev ? buildNavLink(prev, 'prev') : document.createElement('span'));
    nav.append(next ? buildNavLink(next, 'next') : document.createElement('span'));
  } else {
    document.getElementById('progress-label').textContent = lesson.module || '';
    document.getElementById('progress-bar').style.width = '0%';
    document.getElementById('lesson-nav').innerHTML = '';
  }

  document.title = lesson.title + ' — VisualLearn C#';
}

/* ---- 8) sessionStorage cache + boot ---- */
const LESSONS_CACHE_KEY = 'vl_published_lessons';

function stableSerialize(lessons) {
  return JSON.stringify(lessons, (_, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.keys(val).sort().reduce((acc, k) => { acc[k] = val[k]; return acc; }, {})
      : val
  );
}

function readLessonsCache() {
  try {
    const raw = sessionStorage.getItem(LESSONS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch (_) {
    return null;
  }
}

function writeLessonsCache(lessons) {
  try {
    if (Array.isArray(lessons) && lessons.length) {
      sessionStorage.setItem(LESSONS_CACHE_KEY, stableSerialize(lessons));
    }
  } catch (_) { /* ignore storage errors */ }
}

async function loadLesson() {
  const id = getLessonId();
  const cachedRows = readLessonsCache();
  let renderedCached = false;
  let cachedSerialized = '';

  if (cachedRows) {
    const cachedLessons = cachedRows.map(rowToLesson);
    const cachedLesson = id
      ? cachedLessons.find((l) => l.id === id)
      : cachedLessons[0];
    if (cachedLesson) {
      renderLesson(cachedLesson, cachedLessons);
      renderedCached = true;
      cachedSerialized = stableSerialize(cachedRows);
    }
  }

  if (!renderedCached) {
    showStatus('loading',
      '<strong style="display:block;margin-bottom:4px">Loading lesson…</strong>' +
      '<span class="text-sm">Fetching from ' + (fbDb ? 'Firebase' : 'local data') + '.</span>'
    );
  }

  try {
    let rawRows = null;

    if (fbDb) {
      // Refresh from Firestore in the background (or foreground on cold cache).
      try {
        const allSnap = await fbDb
          .collection('lessons')
          .where('status', '==', 'published')
          .get();

        if (allSnap.empty) {
          throw new Error('No published lessons in Firestore yet.');
        }

        rawRows = allSnap.docs
          .map((doc) => Object.assign({ id: doc.id }, doc.data()))
          .sort(compareLessons);

        writeLessonsCache(rawRows);
      } catch (liveErr) {
        if (renderedCached) {
          console.warn('[lessons] Background Firebase refresh failed, keeping cached lesson:', liveErr);
          return;
        }
        console.warn('[lessons] Firebase fetch failed, falling back to local JSON:', liveErr);
        const res = await fetch('data/lessons.json');
        if (!res.ok) throw new Error('Failed to load local lessons.json');
        const data = await res.json();
        rawRows = (Array.isArray(data.lessons) ? data.lessons.slice() : []).sort(compareLessons);
        writeLessonsCache(rawRows);
        showOfflineBanner();
      }
    } else {
      if (renderedCached) return;
      // No Firebase configured at all — local JSON only.
      const res = await fetch('data/lessons.json');
      if (!res.ok) throw new Error('Failed to load lessons.json (status ' + res.status + ')');
      const data = await res.json();
      rawRows = (Array.isArray(data.lessons) ? data.lessons.slice() : []).sort(compareLessons);
      writeLessonsCache(rawRows);
    }

    const freshSerialized = stableSerialize(rawRows);
    if (renderedCached && freshSerialized === cachedSerialized) {
      return;
    }

    const allLessons = rawRows.map(rowToLesson);
    const lesson = (id ? allLessons.find((l) => l.id === id) : null) || allLessons[0];

    if (!lesson) {
      throw new Error('No lesson found with id "' + (id || '') + '".');
    }

    renderLesson(lesson, allLessons);
  } catch (err) {
    console.error('[lessons] load error:', err);
    if (!renderedCached) {
      showStatus('error',
        '<strong style="display:block;margin-bottom:4px">Could not load this lesson.</strong>' +
        '<span class="text-sm">' + escapeHtml(err.message || String(err)) + '</span>' +
        '<br><a href="index.html" class="btn btn-ghost btn-sm" style="margin-top:var(--space-3)">← Back to home</a>'
      );
    }
  }
}

function showOfflineBanner() {
  // A small dismissible banner at the top of the page saying we're using local data.
  let banner = document.getElementById('offline-banner');
  if (banner) return;
  banner = document.createElement('div');
  banner.id = 'offline-banner';
  banner.className = 'offline-banner';
  banner.innerHTML =
    '⚠️ Could not reach Firebase — showing local lesson data. ' +
    '<button type="button" class="link-btn" id="dismiss-offline">Dismiss</button>';
  document.body.prepend(banner);
  document.getElementById('dismiss-offline').addEventListener('click', () => banner.remove());
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

loadLesson();
