/* =========================================================
   nav.js — Phase 2 interactivity (no backend)
   ---------------------------------------------------------
   1) Mobile hamburger menu toggle
   2) Sidebar active-link highlighting (notes.html)
   Plain DOM only — no frameworks, no server calls.
   Loaded with `defer`, so the HTML is already parsed
   by the time this runs.
   ========================================================= */

/* ---- 1) Mobile menu toggle ----
   The hamburger button (.nav-toggle) and the menu panel
   (.nav-menu) are hidden on desktop via CSS. On small
   screens we simply add/remove the `nav-open` class on
   the <header>, and CSS shows the dropdown. */
const header = document.querySelector('.site-header');
const toggle = document.querySelector('.nav-toggle');

if (header && toggle) {
  toggle.addEventListener('click', () => {
    // classList.toggle returns true if the class is now present
    const isOpen = header.classList.toggle('nav-open');
    // Keep the button's accessibility state in sync for screen readers
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  // Close the menu automatically after a link is tapped (nice on phones)
  header.querySelectorAll('.nav-menu a').forEach((link) => {
    link.addEventListener('click', () => {
      header.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ---- 2) Sidebar active-link highlighting (notes.html) ----
   Grab every link in the notes sidebar. When one is clicked
   we clear the `active` class from all of them and add it to
   the clicked one. We also update the main heading so the
   page feels responsive. */
const sidebarLinks = document.querySelectorAll('.notes-sidebar a');

if (sidebarLinks.length) {
  const heading = document.querySelector('.notes-layout section h2');

  sidebarLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      // These links are placeholders (#); stop the page from jumping to the top
      e.preventDefault();

      sidebarLinks.forEach((l) => l.classList.remove('active'));
      link.classList.add('active');

      // Show which week is selected in the main title
      if (heading) heading.textContent = link.textContent.trim();
    });
  });
}
