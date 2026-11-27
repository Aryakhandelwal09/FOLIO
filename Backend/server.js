const express = require("express");
const cors = require("cors");
const db = require("./db");
const { getRecommendations } = require("./recommend");
const { generateBookContent } = require("./chapterText");
const { hashPassword, verifyPassword, generateToken, requireAuth, requireOwnProfile } = require("./auth");

const app = express();
app.use(cors());
app.use(express.json());

// ---------- auth ----------

app.post("/api/auth/signup", (req, res) => {
  const { name, password } = req.body;
  if (!name || !password) return res.status(400).json({ error: "Name and password are required" });
  if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });

  const existing = db.prepare("SELECT id FROM profiles WHERE lower(name) = lower(?)").get(name);
  if (existing) return res.status(409).json({ error: "That name is already taken" });

  const initials = name.trim().slice(0, 2).toUpperCase();
  const passwordHash = hashPassword(password);
  const profileId = db.prepare(
    "INSERT INTO profiles (name, avatar_initials, password_hash) VALUES (?, ?, ?)"
  ).run(name, initials, passwordHash).lastInsertRowid;

  const token = generateToken();
  db.prepare("INSERT INTO sessions (token, profile_id) VALUES (?, ?)").run(token, profileId);

  res.json({ token, profile: { id: profileId, name, avatar_initials: initials } });
});

app.post("/api/auth/login", (req, res) => {
  const { name, password } = req.body;
  if (!name || !password) return res.status(400).json({ error: "Name and password are required" });

  const profile = db.prepare("SELECT * FROM profiles WHERE lower(name) = lower(?)").get(name);
  if (!profile || !verifyPassword(password, profile.password_hash)) {
    return res.status(401).json({ error: "Incorrect name or password" });
  }

  const token = generateToken();
  db.prepare("INSERT INTO sessions (token, profile_id) VALUES (?, ?)").run(token, profile.id);

  res.json({
    token,
    profile: { id: profile.id, name: profile.name, avatar_initials: profile.avatar_initials },
  });
});

app.post("/api/auth/logout", (req, res) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth(db), (req, res) => {
  const profile = db.prepare("SELECT id, name, avatar_initials FROM profiles WHERE id = ?").get(req.profileId);
  res.json(profile);
});

// ---------- profiles ----------
// Note: intentionally excludes password_hash from the response.

app.get("/api/profiles", (req, res) => {
  const profiles = db.prepare("SELECT id, name, avatar_initials FROM profiles").all();
  res.json(profiles);
});

// ---------- books ----------

app.get("/api/books", (req, res) => {
  const search = (req.query.search || "").toLowerCase();
  let books;
  if (search) {
    books = db.prepare(`
      SELECT * FROM books
      WHERE lower(title) LIKE ? OR lower(author) LIKE ? OR lower(genre) LIKE ?
    `).all(`%${search}%`, `%${search}%`, `%${search}%`);
  } else {
    books = db.prepare("SELECT * FROM books").all();
  }
  res.json(books);
});

app.get("/api/books/:id", (req, res) => {
  const book = db.prepare("SELECT * FROM books WHERE id = ?").get(req.params.id);
  if (!book) return res.status(404).json({ error: "Book not found" });
  res.json(book);
});

// Chapter text for the reading screen. Generated deterministically (see
// chapterText.js) rather than stored, since these are demo placeholder books.
app.get("/api/books/:id/content", (req, res) => {
  const book = db.prepare("SELECT * FROM books WHERE id = ?").get(req.params.id);
  if (!book) return res.status(404).json({ error: "Book not found" });
  const chapters = generateBookContent(book);
  res.json({ bookId: book.id, title: book.title, chapters });
});

// ---------- reading history ----------

// Full history for the dashboard
app.get("/api/history/:profileId", requireAuth(db), requireOwnProfile, (req, res) => {
  const rows = db.prepare(`
    SELECT rh.id, rh.status, rh.progress, rh.last_read_at,
           b.id AS book_id, b.title, b.author, b.genre, b.pages, b.rating, b.cover_url
    FROM reading_history rh
    JOIN books b ON b.id = rh.book_id
    WHERE rh.profile_id = ?
    ORDER BY rh.last_read_at DESC
  `).all(req.params.profileId);
  res.json(rows);
});

// Dashboard summary stats
app.get("/api/history/:profileId/stats", requireAuth(db), requireOwnProfile, (req, res) => {
  const profileId = req.params.profileId;

  const totals = db.prepare(`
    SELECT
      COUNT(*) FILTER (WHERE status = 'completed') AS books_completed,
      COUNT(*) FILTER (WHERE status = 'reading') AS books_in_progress,
      COALESCE(SUM(CASE WHEN status = 'completed' THEN b.pages ELSE 0 END), 0) AS pages_read
    FROM reading_history rh
    JOIN books b ON b.id = rh.book_id
    WHERE rh.profile_id = ?
  `).get(profileId);

  const favoriteGenre = db.prepare(`
    SELECT b.genre, COUNT(*) AS n
    FROM reading_history rh
    JOIN books b ON b.id = rh.book_id
    WHERE rh.profile_id = ?
    GROUP BY b.genre
    ORDER BY n DESC
    LIMIT 1
  `).get(profileId);

  res.json({
    ...totals,
    favorite_genre: favoriteGenre ? favoriteGenre.genre : null,
  });
});

// Add a book to a profile's history, or update its progress
app.post("/api/history", requireAuth(db), (req, res) => {
  const { book_id, status, progress } = req.body;
  const profile_id = req.profileId;
  if (!book_id) {
    return res.status(400).json({ error: "book_id is required" });
  }

  db.prepare(`
    INSERT INTO reading_history (profile_id, book_id, status, progress, last_read_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(profile_id, book_id)
    DO UPDATE SET status = excluded.status, progress = excluded.progress, last_read_at = CURRENT_TIMESTAMP
  `).run(profile_id, book_id, status || "reading", progress || 0);

  db.prepare(`INSERT INTO activity_log (profile_id, book_id) VALUES (?, ?)`).run(profile_id, book_id);

  res.json({ ok: true });
});

// Last 7 days of reading activity (page turns / progress updates per day),
// for the dashboard's activity chart. Real data, not fabricated hours —
// we don't track session duration, so this counts actual update events.
app.get("/api/history/:profileId/activity", requireAuth(db), requireOwnProfile, (req, res) => {
  const rows = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS count
    FROM activity_log
    WHERE profile_id = ? AND created_at >= datetime('now', '-6 days', 'start of day')
    GROUP BY day
  `).all(req.params.profileId);

  const byDay = Object.fromEntries(rows.map(r => [r.day, r.count]));
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ date: key, count: byDay[key] || 0 });
  }
  res.json(days);
});

// ---------- recommendations ----------
// Hybrid engine: content-based genre affinity + collaborative filtering via
// co-occurrence with other profiles + popularity fallback. See recommend.js
// for the full scoring breakdown.

app.get("/api/recommendations/:profileId", requireAuth(db), requireOwnProfile, (req, res) => {
  const limit = Number(req.query.limit) || 10;
  const recommendations = getRecommendations(db, req.params.profileId, limit);
  res.json(recommendations);
});

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`Folio API running at http://localhost:${PORT}`);
});