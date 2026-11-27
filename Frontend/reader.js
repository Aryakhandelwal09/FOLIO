const params = new URLSearchParams(window.location.search);
const BOOK_ID = Number(params.get("book"));
const LOGGED_IN_PROFILE = requireLogin();
const PROFILE_ID = LOGGED_IN_PROFILE ? LOGGED_IN_PROFILE.id : null;

let PAGES = [];       // flattened { chapterTitle, text }
let CURRENT_PAGE = 0;
let BOOK = null;
let FONT_SIZES = [16, 19, 23];
let fontSizeIndex = 1;

const els = {
  bookTitle: document.getElementById("readerBookTitle"),
  chapterTitle: document.getElementById("readerChapterTitle"),
  text: document.getElementById("readerText"),
  pageCount: document.getElementById("readerPageCount"),
  percent: document.getElementById("readerPercent"),
  progressFill: document.getElementById("readerProgressFill"),
  progressTrack: document.getElementById("readerProgressTrack"),
  mascot: document.getElementById("readerMascot"),
  prevBtn: document.getElementById("prevPageBtn"),
  nextBtn: document.getElementById("nextPageBtn"),
  lightOverlay: document.getElementById("lightOverlay"),
  lightPanel: document.getElementById("lightPanel"),
  lightSlider: document.getElementById("lightSlider"),
  lightToggleBtn: document.getElementById("lightToggleBtn"),
  dndToggleBtn: document.getElementById("dndToggleBtn"),
  dndExitBtn: document.getElementById("dndExitBtn"),
  fontSizeBtn: document.getElementById("fontSizeBtn"),
};

els.mascot.innerHTML = mascotSVG(30);

function renderPage() {
  const page = PAGES[CURRENT_PAGE];
  if (!page) return;
  els.chapterTitle.textContent = page.chapterTitle;
  els.text.textContent = page.text;
  els.text.style.animation = "none";
  void els.text.offsetWidth;
  els.text.style.animation = "";

  const pct = Math.round(((CURRENT_PAGE + 1) / PAGES.length) * 100);
  els.pageCount.textContent = `Page ${CURRENT_PAGE + 1} of ${PAGES.length}`;
  els.percent.textContent = `${pct}%`;
  els.progressFill.style.width = `${pct}%`;
  els.mascot.style.left = `${pct}%`;

  els.prevBtn.disabled = CURRENT_PAGE === 0;
  els.nextBtn.disabled = CURRENT_PAGE === PAGES.length - 1;
}

let saveTimer = null;
function saveProgress() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const pct = Math.round(((CURRENT_PAGE + 1) / PAGES.length) * 100);
    const status = pct >= 100 ? "completed" : "reading";
    Api.updateHistory(PROFILE_ID, BOOK_ID, status, pct);
  }, 500);
}

function goToPage(index) {
  if (index === CURRENT_PAGE) return;
  const newIndex = Math.max(0, Math.min(PAGES.length - 1, index));
  if (newIndex === CURRENT_PAGE) return;

  // Page turn effect
  const direction = newIndex > CURRENT_PAGE ? "next" : "prev";
  els.text.classList.add(`turning-${direction}`);
  
  sounds.page.currentTime = 0;
  sounds.page.play().catch(() => {});

  setTimeout(() => {
    CURRENT_PAGE = newIndex;
    renderPage();
    els.text.classList.remove(`turning-${direction}`);
    saveProgress();
  }, 250);
}

els.prevBtn.addEventListener("click", () => goToPage(CURRENT_PAGE - 1));
els.nextBtn.addEventListener("click", () => goToPage(CURRENT_PAGE + 1));
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") goToPage(CURRENT_PAGE + 1);
  if (e.key === "ArrowLeft") goToPage(CURRENT_PAGE - 1);
  if (e.key === "Escape") document.body.classList.remove("dnd-mode");
});

// ---------- font size ----------
els.fontSizeBtn.addEventListener("click", () => {
  fontSizeIndex = (fontSizeIndex + 1) % FONT_SIZES.length;
  document.documentElement.style.setProperty("--reader-font-size", `${FONT_SIZES[fontSizeIndex]}px`);
});

// ---------- sounds ----------
const sounds = {
  lamp: new Audio("https://www.soundjay.com/buttons/sounds/button-3.mp3"),
  page: new Audio("https://www.soundjay.com/button/sounds/button-20.mp3"),
};
sounds.lamp.volume = 0.3;
sounds.page.volume = 0.2;

// ---------- reading light (lamp glow effect) ----------
let lampOn = true;

function applyWarmth(value) {
  if (lampOn) {
    els.lightOverlay.style.opacity = value / 100;
  }
}

function toggleLamp() {
  lampOn = !lampOn;
  sounds.lamp.currentTime = 0;
  sounds.lamp.play().catch(() => {}); // catch to prevent error if user hasn't interacted yet
  if (lampOn) {
    els.lightOverlay.classList.remove("lamp-off");
    els.lightOverlay.classList.add("lamp-on");
    applyWarmth(els.lightSlider.value);
    els.lightToggleBtn.classList.add("active");
    els.lightToggleBtn.title = "Turn lamp off";
  } else {
    els.lightOverlay.classList.remove("lamp-on");
    els.lightOverlay.classList.add("lamp-off");
    els.lightOverlay.style.opacity = 0;
    els.lightToggleBtn.classList.remove("active");
    els.lightToggleBtn.title = "Turn lamp on";
  }
}

// Initial state
els.lightOverlay.classList.add("lamp-on");
applyWarmth(els.lightSlider.value);

els.lightSlider.addEventListener("input", (e) => applyWarmth(e.target.value));

// Double functionality: click to toggle lamp, long press or separate button for panel? 
// Brief says: "a button for on and off". Let's make the main button toggle the lamp, 
// and we can show the warmth slider when the lamp is on.
els.lightToggleBtn.addEventListener("click", () => {
  toggleLamp();
  if (lampOn) {
    els.lightPanel.classList.add("open");
  } else {
    els.lightPanel.classList.remove("open");
  }
});

// ---------- do not disturb ----------
els.dndToggleBtn.addEventListener("click", () => {
  document.body.classList.add("dnd-mode");
  els.dndToggleBtn.classList.add("active");
});
els.dndExitBtn.addEventListener("click", () => {
  document.body.classList.remove("dnd-mode");
  els.dndToggleBtn.classList.remove("active");
});

// ---------- init ----------
(async function init() {
  if (!LOGGED_IN_PROFILE) return; // requireLogin() already redirected
  if (!BOOK_ID) {
    els.text.textContent = "No book selected. Go back to the library and pick one.";
    return;
  }

  const [book, content, history] = await Promise.all([
    fetch(`${API_BASE}/books/${BOOK_ID}`).then(r => r.json()),
    fetch(`${API_BASE}/books/${BOOK_ID}/content`).then(r => r.json()),
    Api.getHistory(PROFILE_ID),
  ]);

  BOOK = book;
  els.bookTitle.textContent = book.title;

  content.chapters.forEach(chapter => {
    chapter.paragraphs.forEach(p => {
      PAGES.push({ chapterTitle: chapter.title, text: p });
    });
  });

  const existing = history.find(h => h.book_id === BOOK_ID);
  if (existing && existing.progress > 0) {
    const startIndex = Math.floor((existing.progress / 100) * (PAGES.length - 1));
    CURRENT_PAGE = Math.max(0, Math.min(PAGES.length - 1, startIndex));
  }

  renderPage();
})();