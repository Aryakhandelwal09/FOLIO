let ALL_BOOKS = [];
let HISTORY = [];
let RECOMMENDATIONS = [];
const LOGGED_IN_PROFILE = requireLogin();
const CURRENT_PROFILE = LOGGED_IN_PROFILE ? LOGGED_IN_PROFILE.id : null;

function cardHTML(book, opts = {}) {
  const g = GENRES[book.genre];
  const historyRow = HISTORY.find(h => h.book_id === book.id);
  const progress = historyRow ? historyRow.progress : 0;
  const progressHTML = !opts.small && progress > 0
    ? `<div class="card__progress"><div class="card__progress-bar" style="width:${progress}%"></div></div>`
    : "";
  const coverImg = book.cover_url
    ? `<img class="card__cover-img" src="${book.cover_url}" alt="" loading="lazy"
         onload="this.parentElement.classList.add('has-cover')"
         onerror="this.style.display='none'">`
    : "";
  const reasonHTML = !opts.small && book.reason
    ? `<p class="card__reason">${book.reason}</p>`
    : "";
  const coverStyle = book.cover_url ? `background:${g.bg};` : `background: ${coverBackground(book, g.bg)};`;
  return `
    <div class="card" data-id="${book.id}">
      <div class="card__cover" style="${coverStyle}">
        ${coverImg}
        <div class="card__cover-text">
          <span class="card__genre">${g.label}</span>
          <span class="card__cover-title">${book.title}</span>
          <span class="card__cover-author">${book.author}</span>
        </div>
      </div>
      ${!opts.small ? `
      <div class="card__meta">
        <span>${book.author}</span>
        <span class="card__rating">★ ${book.rating}</span>
      </div>
      ${progressHTML}
      ${reasonHTML}` : ""}
    </div>`;
}

function buildShelves(searchResults) {
  const shelves = [];

  if (searchResults) {
    shelves.push({ title: `Results for "${searchResults.term}"`, books: searchResults.books });
    return shelves;
  }

  const reading = HISTORY.filter(h => h.status === "reading")
    .map(h => ALL_BOOKS.find(b => b.id === h.book_id))
    .filter(Boolean);
  if (reading.length) shelves.push({ title: "Continue reading", books: reading });

  if (RECOMMENDATIONS.length) {
    shelves.push({
      title: HISTORY.length ? "Recommended for you" : "Highly rated, start here",
      books: RECOMMENDATIONS,
    });
  }

  shelves.push({ title: "Bestsellers this month", books: ALL_BOOKS.filter(b => b.rating >= 4.5) });
  shelves.push({ title: "Science fiction and fantasy", books: ALL_BOOKS.filter(b => b.genre === "fantasy" || b.genre === "scifi") });
  shelves.push({ title: "Mystery and thriller", books: ALL_BOOKS.filter(b => b.genre === "mystery") });
  shelves.push({ title: "Classics worth revisiting", books: ALL_BOOKS.filter(b => b.genre === "classic") });
  shelves.push({ title: "Romance and nonfiction", books: ALL_BOOKS.filter(b => b.genre === "romance" || b.genre === "nonfiction") });

  return shelves;
}

function renderShelves(searchResults) {
  const container = document.getElementById("shelves");
  container.innerHTML = "";
  const shelves = buildShelves(searchResults).filter(s => s.books.length > 0);

  shelves.forEach((shelf, idx) => {
    const section = document.createElement("section");
    section.className = "shelf";
    section.innerHTML = `
      <div class="shelf__header">
        <h2 class="shelf__title">${shelf.title}</h2>
        <span class="shelf__count">${shelf.books.length} title${shelf.books.length > 1 ? "s" : ""}</span>
      </div>
      <div class="shelf__track-wrap">
        <button class="shelf__arrow shelf__arrow--left" aria-label="Scroll left">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
        <div class="shelf__track" id="track-${idx}">
          ${shelf.books.map(b => cardHTML(b)).join("")}
        </div>
        <button class="shelf__arrow shelf__arrow--right" aria-label="Scroll right">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="shelf__lip"></div>
    `;
    container.appendChild(section);

    const track = section.querySelector(".shelf__track");
    section.querySelector(".shelf__arrow--left").addEventListener("click", () => track.scrollBy({ left: -600, behavior: "smooth" }));
    section.querySelector(".shelf__arrow--right").addEventListener("click", () => track.scrollBy({ left: 600, behavior: "smooth" }));
  });

  container.querySelectorAll(".card").forEach(card => {
    card.addEventListener("click", () => openModal(Number(card.dataset.id)));
  });
}

function renderHero() {
  const pick = (RECOMMENDATIONS && RECOMMENDATIONS.length) ? RECOMMENDATIONS[0] : null;
  const fallback = ALL_BOOKS.slice().sort((a, b) => b.rating - a.rating)[0];
  const book = pick || fallback;
  if (!book) return;

  // Netflix-style hero with book cover as background
  const heroEl = document.getElementById("hero");
  if (book.cover_url) {
    heroEl.style.backgroundImage = `url('${book.cover_url}')`;
    heroEl.style.backgroundSize = "cover";
    heroEl.style.backgroundPosition = "center";
  }

  document.getElementById("heroEyebrow").textContent = pick && pick.reason
    ? `Featured for you — ${pick.reason}`
    : "Featured this week";
  document.getElementById("heroTitle").textContent = book.title;
  document.getElementById("heroMeta").innerHTML =
    `${GENRES[book.genre].label} · ${book.year} · ${book.pages} pages · <span class="rating">★ ${book.rating}</span>`;
  document.getElementById("heroBlurb").textContent = book.synopsis;
  document.getElementById("heroReadBtn").onclick = () => window.location.href = `Reader.html?book=${book.id}`;
  document.getElementById("heroInfoBtn").onclick = () => openModal(book.id);
}

function openModal(id) {
  const book = ALL_BOOKS.find(b => b.id === id);
  if (!book) return;
  const g = GENRES[book.genre];
  const historyRow = HISTORY.find(h => h.book_id === book.id);
  const similar = ALL_BOOKS.filter(b => b.genre === book.genre && b.id !== book.id).slice(0, 5);

  const modalHeroStyle = book.cover_url 
    ? `background-image: url('${book.cover_url}'); background-size: cover; background-position: center;`
    : `background: ${g.bg};`;

  document.getElementById("modalBody").innerHTML = `
    <div class="modal__hero" style="${modalHeroStyle}">
      <div class="modal__hero-scrim"></div>
      <span class="modal__hero-title">${book.title}</span>
    </div>
    <div class="modal__content">
      <div class="modal__meta-row">
        <span class="card__rating">★ ${book.rating}</span>
        <span>${g.label}</span>
        <span>${book.year}</span>
        <span>${book.pages} pages</span>
        <span>${book.author}</span>
      </div>
      <p class="modal__synopsis">${book.synopsis}</p>
      <div class="modal__actions">
        <button class="btn btn--primary" id="modalReadBtn">
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 4v16l14-8L6 4Z" fill="currentColor"/></svg>
          ${historyRow && historyRow.status === "reading" ? "Continue reading" : "Start reading"}
        </button>
        <button class="btn btn--ghost" id="modalCompleteBtn">Mark completed</button>
        <button class="btn btn--ghost" id="modalWishlistBtn">+ My shelf</button>
      </div>
      ${similar.length ? `
      <h3 class="modal__section-title">More like this</h3>
      <div class="modal__similar">
        ${similar.map(b => cardHTML(b, { small: true })).join("")}
      </div>` : ""}
    </div>
  `;

  document.getElementById("modalReadBtn").addEventListener("click", () => {
    window.location.href = `Reader.html?book=${book.id}`;
  });
  document.getElementById("modalCompleteBtn").addEventListener("click", async () => {
    await Api.updateHistory(CURRENT_PROFILE, book.id, "completed", 100);
    await refreshProfileData();
    closeModal();
  });
  document.getElementById("modalWishlistBtn").addEventListener("click", async () => {
    await Api.updateHistory(CURRENT_PROFILE, book.id, "wishlist", 0);
    await refreshProfileData();
    closeModal();
  });

  document.getElementById("modalBody").querySelectorAll(".card").forEach(card => {
    card.addEventListener("click", () => openModal(Number(card.dataset.id)));
  });

  document.getElementById("modalBackdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
}

async function refreshProfileData() {
  const [history, recs] = await Promise.all([
    Api.getHistory(CURRENT_PROFILE),
    Api.getRecommendations(CURRENT_PROFILE),
  ]);
  HISTORY = history;
  RECOMMENDATIONS = recs;
  renderShelves();
}

function showLoggedInUser() {
  const nameEl = document.getElementById("loggedInName");
  if (nameEl) nameEl.textContent = LOGGED_IN_PROFILE.name;
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", logoutAndRedirect);
}

document.getElementById("modalClose").addEventListener("click", closeModal);
document.getElementById("modalBackdrop").addEventListener("click", (e) => {
  if (e.target.id === "modalBackdrop") closeModal();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

const searchToggle = document.getElementById("searchToggle");
const searchInput = document.getElementById("searchInput");
searchToggle.addEventListener("click", () => {
  searchInput.classList.toggle("open");
  if (searchInput.classList.contains("open")) searchInput.focus();
});
searchInput.addEventListener("input", async (e) => {
  const term = e.target.value.trim();
  if (!term) { renderShelves(); return; }
  const results = await Api.getBooks(term);
  renderShelves({ term, books: results });
});

window.addEventListener("scroll", () => {
  document.getElementById("navbar").classList.toggle("scrolled", window.scrollY > 30);
});

(async function init() {
  if (!LOGGED_IN_PROFILE) return; // requireLogin() already redirected
  initAmbient("library");
  showLoggedInUser();
  ALL_BOOKS = await Api.getBooks();
  await refreshProfileData();
  renderHero();
})();
