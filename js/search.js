/* =========================================================
   search.js — Phase 2: live filter of the notes grid
   ---------------------------------------------------------
   As the user types in the search box, we hide any resource
   card whose text doesn't include the query. Pure client-side.
   ========================================================= */

// The <input id="notes-search"> we added to notes.html
const searchInput = document.querySelector('#notes-search');

// Every resource card inside the notes grid
const cards = document.querySelectorAll('.notes-grid .card');

if (searchInput && cards.length) {
  // The 'input' event fires on every keystroke
  searchInput.addEventListener('input', () => {
    // .trim() removes spaces; .toLowerCase() makes the match case-insensitive
    const query = searchInput.value.trim().toLowerCase();

    cards.forEach((card) => {
      // textContent returns ALL text inside the card (title, size, badge…)
      const text = card.textContent.toLowerCase();

      // Show the card if it contains the query, otherwise hide it.
      // Setting display:'' restores the stylesheet's default (flex/grid).
      card.style.display = text.includes(query) ? '' : 'none';
    });
  });
}
