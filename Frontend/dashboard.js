const LOGGED_IN_PROFILE = requireLogin();
const CURRENT_PROFILE = LOGGED_IN_PROFILE ? LOGGED_IN_PROFILE.id : null;

const STAT_ICONS = {
  completed: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 4v16M4 9h4" stroke="currentColor" stroke-width="2"/></svg>`,
  progress: `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l4 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  pages: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1V5Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
  genre: `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 19V5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
};

function coverThumbHTML(row) {
  const g = GENRES[row.genre];
  if (row.cover_url) {
    return `<div class="reading-row__cover"><img src="${row.cover_url}" alt="" onerror="this.style.display='none'; this.parentElement.style.background='${g.bg}';"></div>`;
  }
  return `<div class="reading-row__cover" style="background:${coverBackground({ title: row.title }, g.bg)};"></div>`;
}

function readingRowHTML(row, actionLabel, actionClass) {
  return `
    <div class="reading-row">
      ${coverThumbHTML(row)}
      <div class="reading-row__info">
        <p class="reading-row__title">${row.title}</p>
        <p class="reading-row__author">${row.author} · ${GENRES[row.genre].label}</p>
      </div>
      <div class="reading-row__progress-wrap">
        <div class="reading-row__progress-bar">
          <div class="reading-row__progress-fill" style="width:${row.progress}%"></div>
        </div>
        <span class="reading-row__progress-label">${row.progress}% complete</span>
      </div>
      <button class="reading-row__action ${actionClass || ""}" onclick="window.location.href='Reader.html?book=${row.book_id}'">${actionLabel}</button>
    </div>
  `;
}

function renderStats(stats) {
  const badges = [
    { icon: STAT_ICONS.completed, label: "Books completed", value: stats.books_completed },
    { icon: STAT_ICONS.progress, label: "In progress", value: stats.books_in_progress },
    { icon: STAT_ICONS.pages, label: "Pages read", value: stats.pages_read },
    { icon: STAT_ICONS.genre, label: "Favorite genre", value: stats.favorite_genre ? GENRES[stats.favorite_genre].label : "—" },
  ];
  document.getElementById("statBadges").innerHTML = badges.map(b => `
    <div class="stat-badge">
      <div class="stat-badge__icon">${b.icon}</div>
      <div>
        <p class="stat-badge__label">${b.label}</p>
        <p class="stat-badge__value">${b.value}</p>
      </div>
    </div>
  `).join("");
}

function renderActivity(activity) {
  const max = Math.max(1, ...activity.map(a => a.count));
  document.getElementById("activityChart").innerHTML = activity.map(a => {
    const dayLabel = new Date(a.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "narrow" });
    const heightPct = Math.max(6, (a.count / max) * 100);
    return `
      <div class="activity-bar-wrap">
        <div class="activity-bar ${a.count > 0 ? "has-activity" : ""}" style="height:${heightPct}%"></div>
        <span class="activity-bar-label">${dayLabel}</span>
      </div>
    `;
  }).join("");
}

function renderMascot(profileName, stats) {
  document.getElementById("mascotIllustration").innerHTML = mascotSVG(56);
  const greeting = document.getElementById("mascotGreeting");
  const subtitle = document.getElementById("mascotSubtitle");

  if (stats.books_in_progress > 0) {
    greeting.textContent = `Keep going, ${profileName}!`;
    subtitle.textContent = `You've got ${stats.books_in_progress} book${stats.books_in_progress > 1 ? "s" : ""} in progress.`;
  } else if (stats.books_completed > 0) {
    greeting.textContent = `Nicely done, ${profileName}.`;
    subtitle.textContent = `${stats.books_completed} book${stats.books_completed > 1 ? "s" : ""} finished so far.`;
  } else {
    greeting.textContent = `Hi, ${profileName}.`;
    subtitle.textContent = "Pick something from the shelf to get started.";
  }
}

function showLoggedInUser() {
  const nameEl = document.getElementById("loggedInName");
  if (nameEl) nameEl.textContent = LOGGED_IN_PROFILE.name;
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", logoutAndRedirect);
}

function renderJourney(stats, history, activity) {
  // Get user's favorite genre for avatar
  const favoriteGenre = stats.favorite_genre || 'classic';
  const avatarSVG = getAvatarForGenre(favoriteGenre);
  
  // Streak calculation (simple mock based on recent activity)
  const streak = activity.filter(a => a.count > 0).length;
  const streakEl = document.getElementById("streakValue");
  streakEl.innerHTML = `<div style="display:flex; align-items:center; gap:8px;"><div style="width:32px; height:32px; border-radius:50%; overflow:hidden;">${avatarSVG}</div><span>${streak} days</span></div>`;
  
  // Time in room calculation (mock: pages / 1.5 pages per minute)
  const hours = Math.round(stats.pages_read / 90);
  const timeEl = document.getElementById("timeInRoom");
  timeEl.innerHTML = `<div style="display:flex; align-items:center; gap:8px;"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span>${hours}h</span></div>`;

  // Heatmap generation
  const heatmap = document.getElementById("readingHeatmap");
  heatmap.innerHTML = "";
  // Generate 56 cells (8 weeks)
  for (let i = 0; i < 56; i++) {
    const cell = document.createElement("div");
    cell.className = "heatmap-cell";
    // Mock activity density
    const random = Math.random();
    if (random > 0.8) cell.classList.add("active-3");
    else if (random > 0.6) cell.classList.add("active-2");
    else if (random > 0.4) cell.classList.add("active-1");
    heatmap.appendChild(cell);
  }

  // Timeline generation with featured book image
  const timeline = document.getElementById("journeyTimeline");
  const completed = history.filter(h => h.status === "completed").slice(0, 3);
  timeline.innerHTML = completed.map(h => `
    <div class="timeline-item">
      <div style="display:flex; gap:12px; align-items:flex-start;">
        <div style="width:40px; height:56px; flex-shrink:0; border-radius:4px; background:var(--border); overflow:hidden;">
          ${h.cover_url ? `<img src="${h.cover_url}" style="width:100%; height:100%; object-fit:cover;" alt="${h.title}"/>` : ''}
        </div>
        <div>
          <span class="timeline-item__title">Finished: ${h.title}</span>
          <span class="timeline-item__date">${new Date(h.last_read_at).toLocaleDateString()}</span>
        </div>
      </div>
    </div>
  `).join("") || `<p class="panel__caption">Your milestones will appear here.</p>`;
}

async function loadDashboard() {
  const [stats, history, activity] = await Promise.all([
    Api.getStats(CURRENT_PROFILE),
    Api.getHistory(CURRENT_PROFILE),
    Api.getActivity(CURRENT_PROFILE),
  ]);

  renderStats(stats);
  renderActivity(activity);
  renderMascot(LOGGED_IN_PROFILE.name, stats);
  renderJourney(stats, history, activity);

  const reading = history.filter(h => h.status === "reading");
  const completed = history.filter(h => h.status === "completed");
  const wishlist = history.filter(h => h.status === "wishlist");

  document.getElementById("readingList").innerHTML = reading.map(r => readingRowHTML(r, "Continue")).join("");
  document.getElementById("completedList").innerHTML = completed.map(r => readingRowHTML(r, "Read again", "reading-row__action--ghost")).join("");
  document.getElementById("wishlistList").innerHTML = wishlist.map(r => readingRowHTML(r, "Start reading")).join("");
}

(async function init() {
  if (!LOGGED_IN_PROFILE) return; // requireLogin() already redirected
  initAmbient("shelf");
  showLoggedInUser();
  await loadDashboard();
})();
