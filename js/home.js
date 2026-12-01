/* =========================================================
   home.js — Dynamic Featured Lessons grid on index.html
   ---------------------------------------------------------
   - Fetches published lessons from Cloud Firestore (falls back
     to data/lessons.json when offline/unconfigured).
   - Replaces the static bento tiles so newly added or archived
     lessons in admin.html appear/disappear automatically.
   ========================================================= */

(function () {
  const grid = document.getElementById('featured-lessons');
  if (!grid) return;

  function badgeClass(lesson) {
    const d = (lesson.difficulty || '').toLowerCase();
    if (d === 'beginner') return 'badge-primary';
    if (d === 'advanced') return 'badge-accent';
    if (d === 'important') return 'badge-warning';
    return '';
  }

  function iconFor(lesson, idx) {
    if (idx === 0) return '▶';
    const id = (lesson.id || '').toLowerCase();
    if (id.includes('variable') || id.includes('type')) return '🔤';
    if (id.includes('control')) return '🔀';
    if (id.includes('method')) return '⚙️';
    if (id.includes('object')) return '🧩';
    if (id.includes('collection')) return '📚';
    if (id.includes('exception')) return '🛡️';
    return '📘';
  }

  function firstParagraph(lesson) {
    const blocks = Array.isArray(lesson.content) ? lesson.content
                 : (Array.isArray(lesson.blocks) ? lesson.blocks : []);
    const p = blocks.find((b) => b && b.type === 'paragraph' && b.text);
    if (!p) return '';
    return p.text.length > 110 ? p.text.slice(0, 107).trim() + '…' : p.text;
  }

  function buildTile(lesson, idx, total) {
    const a = document.createElement('a');
    a.href = 'lesson.html?id=' + encodeURIComponent(lesson.id);
    a.className = 'card card-hover bento-card' + (idx === 0 ? ' span-2 row-2' : '');
    a.style.textDecoration = 'none';

    const top = document.createElement('div');
    const ico = document.createElement('div');
    ico.className = 'bento-icon';
    ico.textContent = iconFor(lesson, idx);

    const h3 = document.createElement('h3');
    h3.textContent = lesson.title || lesson.id;

    top.append(ico, h3);

    if (idx === 0) {
      const desc = firstParagraph(lesson);
      if (desc) {
        const p = document.createElement('p');
        p.textContent = desc;
        top.append(p);
      }
    }

    const badge = document.createElement('span');
    badge.className = 'badge ' + badgeClass(lesson);
    if (idx === 0) {
      badge.textContent = (lesson.difficulty || 'Beginner') + ' · ' + total + ' lessons';
    } else {
      badge.textContent = lesson.difficulty || lesson.module || 'Lesson';
    }

    a.append(top, badge);
    return a;
  }

  async function loadFeatured() {
    try {
      let lessons = null;
      if (typeof fbDb !== 'undefined' && fbDb) {
        try {
          const snap = await fbDb
            .collection('lessons')
            .where('status', '==', 'published')
            .get();
          if (!snap.empty) {
            lessons = snap.docs
              .map((doc) => Object.assign({ id: doc.id }, doc.data()))
              .sort((a, b) =>
                String(a.module || '').localeCompare(String(b.module || '')) ||
                String(a.title || '').localeCompare(String(b.title || ''))
              );
          }
        } catch (err) {
          console.warn('[home] Firestore fetch failed, keeping fallback:', err);
        }
      }

      if (!lessons) {
        const res = await fetch('data/lessons.json');
        if (!res.ok) return;
        const json = await res.json();
        lessons = Array.isArray(json.lessons) ? json.lessons : [];
      }

      if (!lessons.length) return;

      grid.innerHTML = '';
      lessons.forEach((lesson, idx) => {
        grid.append(buildTile(lesson, idx, lessons.length));
      });
    } catch (err) {
      console.warn('[home] could not render featured lessons:', err);
    }
  }

  loadFeatured();
})();
