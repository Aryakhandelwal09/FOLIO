const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const { hashPassword } = require("./auth");

const db = new DatabaseSync(path.join(__dirname, "folio.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    avatar_initials TEXT NOT NULL,
    password_hash TEXT
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    genre TEXT NOT NULL,
    year INTEGER NOT NULL,
    pages INTEGER NOT NULL,
    rating REAL NOT NULL,
    synopsis TEXT NOT NULL,
    cover_url TEXT
  );

  CREATE TABLE IF NOT EXISTS reading_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'wishlist',
    progress INTEGER NOT NULL DEFAULT 0,
    last_read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES profiles(id),
    FOREIGN KEY (book_id) REFERENCES books(id),
    UNIQUE(profile_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL,
    book_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES profiles(id),
    FOREIGN KEY (book_id) REFERENCES books(id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    profile_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (profile_id) REFERENCES profiles(id)
  );
`);

// Migration: if you already ran this project before cover images were added,
// your existing folio.db won't have this column yet. This adds it safely
// without touching your existing data.
const bookColumns = db.prepare("PRAGMA table_info(books)").all();
const hasCoverColumn = bookColumns.some(col => col.name === "cover_url");
if (!hasCoverColumn) {
  console.log("Migrating: adding cover_url column to books table...");
  db.exec("ALTER TABLE books ADD COLUMN cover_url TEXT");
}

const profileColumns = db.prepare("PRAGMA table_info(profiles)").all();
const hasPasswordColumn = profileColumns.some(col => col.name === "password_hash");
if (!hasPasswordColumn) {
  console.log("Migrating: adding password_hash column to profiles table...");
  db.exec("ALTER TABLE profiles ADD COLUMN password_hash TEXT");
}
// Any profile created before login existed has no password set yet — give
// it the same demo password so existing profiles can still log in.
const profilesMissingPassword = db.prepare("SELECT id, name FROM profiles WHERE password_hash IS NULL").all();
if (profilesMissingPassword.length > 0) {
  console.log(`Migrating: setting demo password for ${profilesMissingPassword.length} existing profile(s)...`);
  const setPassword = db.prepare("UPDATE profiles SET password_hash = ? WHERE id = ?");
  const demoHash = hashPassword("reader123");
  for (const p of profilesMissingPassword) setPassword.run(demoHash, p.id);
}

const bookCount = db.prepare("SELECT COUNT(*) AS n FROM books").get().n;

// Self-heal: earlier seeds saved Open Library URLs without ?default=false,
// which meant a missing cover silently returned a blank placeholder image
// instead of failing (so our fallback-to-design never kicked in). This
// repairs any already-seeded rows in place, safely, every time the server
// starts. It's a no-op once your data is already fixed.
const coverFixes = {
  "Pride and Prejudice": "https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg?default=false",
  "Moby-Dick": "https://covers.openlibrary.org/b/isbn/9780142437247-L.jpg?default=false",
  "Jane Eyre": "https://covers.openlibrary.org/b/isbn/9780141441146-L.jpg?default=false",
  "Frankenstein": "https://covers.openlibrary.org/b/isbn/9780141439471-L.jpg?default=false",
  "Dracula": "https://covers.openlibrary.org/b/isbn/9780141439846-L.jpg?default=false",
  "The Odyssey": "https://covers.openlibrary.org/b/isbn/9780140268867-L.jpg?default=false",
};
if (bookCount > 0) {
  const fixStmt = db.prepare(
    "UPDATE books SET cover_url = ? WHERE title = ? AND (cover_url IS NULL OR cover_url NOT LIKE '%default=false%')"
  );
  for (const [title, url] of Object.entries(coverFixes)) {
    fixStmt.run(url, title);
  }
}

// Migration: earlier versions of this project seeded 12 invented demo
// titles. Swapping them in place (matched by their old title) for real
// published books with real cover art, while keeping the same book id --
// so any existing reading_history or activity_log rows still point at the
// right (now real) book instead of becoming orphaned.
const bookSwaps = [
  { oldTitle: "The Midnight Cartographer", title: "The Name of the Wind", author: "Patrick Rothfuss", genre: "fantasy", year: 2007, pages: 662, rating: 4.7,
      synopsis: "A legendary figure living under a false name tells an inn-keeper the true story of his rise from a traveling performer's son to the most notorious man in the world.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780756404079-L.jpg?default=false" },
  { oldTitle: "The Ferrous Garden", title: "Mistborn: The Final Empire", author: "Brandon Sanderson", genre: "fantasy", year: 2006, pages: 541, rating: 4.6,
      synopsis: "In a world blanketed in ash under an immortal tyrant's rule, a street thief with rare magical abilities is recruited into a heist meant to topple an empire.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780765311788-L.jpg?default=false" },
  { oldTitle: "The Glass Algorithm", title: "Project Hail Mary", author: "Andy Weir", genre: "scifi", year: 2021, pages: 496, rating: 4.8,
      synopsis: "A lone astronaut wakes with no memory aboard a spacecraft on a last-ditch mission to save Earth, and has to piece together who he is and what's at stake.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg?default=false" },
  { oldTitle: "Salt and Static", title: "The Left Hand of Darkness", author: "Ursula K. Le Guin", genre: "scifi", year: 1969, pages: 304, rating: 4.3,
      synopsis: "An envoy sent to a wintry planet whose inhabitants have no fixed gender must navigate politics and survival in a society built on entirely different terms than his own.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780441478125-L.jpg?default=false" },
  { oldTitle: "Six Ways to Disappear", title: "The Silent Patient", author: "Alex Michaelides", genre: "mystery", year: 2019, pages: 336, rating: 4.5,
      synopsis: "A woman shoots her husband and never speaks again. A criminal psychotherapist becomes obsessed with uncovering the reason for her silence.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781250301697-L.jpg?default=false" },
  { oldTitle: "The Last Correct Answer", title: "Gone Girl", author: "Gillian Flynn", genre: "mystery", year: 2012, pages: 419, rating: 4.4,
      synopsis: "On the morning of his fifth wedding anniversary, a man's wife disappears, and the case against him builds as the truth proves far stranger than anyone suspects.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780307588364-L.jpg?default=false" },
  { oldTitle: "Everything We Didn't Bury", title: "The Thursday Murder Club", author: "Richard Osman", genre: "mystery", year: 2020, pages: 345, rating: 4.3,
      synopsis: "Four retirees in a peaceful retirement village meet weekly to investigate cold cases, until a real murder on their doorstep gives them a live case to solve.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780241425442-L.jpg?default=false" },
  { oldTitle: "A Quiet Kind of Ruin", title: "The Seven Husbands of Evelyn Hugo", author: "Taylor Jenkins Reid", genre: "romance", year: 2017, pages: 400, rating: 4.7,
      synopsis: "A reclusive Hollywood icon finally tells her life story to an unknown journalist, revealing the truth behind her seven marriages and the career built on secrets.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781501161933-L.jpg?default=false" },
  { oldTitle: "Nine Rules for Falling", title: "Beach Read", author: "Emily Henry", genre: "romance", year: 2020, pages: 361, rating: 4.3,
      synopsis: "A heartbroken romance novelist and a literary writer with crippling writer's block, now next-door neighbors, agree to swap genres for the summer.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781984806734-L.jpg?default=false" },
  { oldTitle: "The Cartography of Us", title: "The Hating Game", author: "Sally Thorne", genre: "romance", year: 2016, pages: 384, rating: 4.2,
      synopsis: "Two rival executive assistants locked in an escalating office feud discover the line between hatred and something else entirely is thinner than either expected.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780062439598-L.jpg?default=false" },
  { oldTitle: "The Weight of Small Rooms", title: "Atomic Habits", author: "James Clear", genre: "nonfiction", year: 2018, pages: 320, rating: 4.8,
      synopsis: "A practical guide to how tiny, consistent changes in behavior compound into remarkable results, and why systems matter more than goals.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false" },
  { oldTitle: "How Rivers Remember", title: "Sapiens: A Brief History of Humankind", author: "Yuval Noah Harari", genre: "nonfiction", year: 2011, pages: 443, rating: 4.6,
      synopsis: "A sweeping account of how Homo sapiens came to dominate the planet, tracing the cognitive, agricultural, and scientific revolutions that shaped human history.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false" },
];
const swapStmt = db.prepare(`
  UPDATE books SET title=@title, author=@author, genre=@genre, year=@year,
    pages=@pages, rating=@rating, synopsis=@synopsis, cover_url=@cover_url
  WHERE title = @oldTitle
`);
if (bookCount > 0) {
  for (const swap of bookSwaps) swapStmt.run(swap);
}

// Migration: if your database was seeded before the "Priya" demo profile was
// added, add her now so the collaborative-filtering part of the
// recommendation engine has overlapping data to work with.
const priyaExists = db.prepare("SELECT id FROM profiles WHERE name = ?").get("Priya");
if (bookCount > 0 && !priyaExists) {
  console.log("Migrating: adding Priya demo profile for collaborative filtering...");
  const insertProfileMigration = db.prepare(`INSERT INTO profiles (name, avatar_initials, password_hash) VALUES (?, ?, ?)`);
  const p3id = insertProfileMigration.run("Priya", "PN", hashPassword("reader123")).lastInsertRowid;
  const insertHistoryMigration = db.prepare(`
    INSERT INTO reading_history (profile_id, book_id, status, progress, last_read_at)
    VALUES (?, ?, ?, ?, datetime('now', ?))
  `);
  insertHistoryMigration.run(p3id, 1, "completed", 100, "-5 days");
  insertHistoryMigration.run(p3id, 7, "reading", 30, "-1 days");
  insertHistoryMigration.run(p3id, 8, "completed", 100, "-10 days");
  insertHistoryMigration.run(p3id, 18, "wishlist", 0, "-2 days");
}

// Migration: existing databases get the activity_log table automatically
// (CREATE TABLE IF NOT EXISTS above handles that), but it starts empty. Seed
// a bit of demo history for Alex so the dashboard's activity chart isn't
// blank on first load after upgrading.
const activityCount = db.prepare("SELECT COUNT(*) AS n FROM activity_log").get().n;
if (bookCount > 0 && activityCount === 0) {
  const alex = db.prepare("SELECT id FROM profiles WHERE name = ?").get("Alex");
  if (alex) {
    console.log("Migrating: seeding demo activity log for the dashboard chart...");
    const insertActivityMigration = db.prepare(`
      INSERT INTO activity_log (profile_id, book_id, created_at)
      VALUES (?, ?, datetime('now', ?))
    `);
    const offsets = ["-6 days", "-6 days", "-5 days", "-4 days", "-4 days", "-4 days",
      "-3 days", "-2 days", "-2 days", "-1 days", "-1 days", "-1 days", "-1 hours"];
    for (const offset of offsets) insertActivityMigration.run(alex.id, 1, offset);
  }
}

if (bookCount === 0) {
  console.log("Seeding database with sample data...");

  const insertBook = db.prepare(`
    INSERT INTO books (title, author, genre, year, pages, rating, synopsis, cover_url)
    VALUES (@title, @author, @genre, @year, @pages, @rating, @synopsis, @cover_url)
  `);

  const books = [
    { title: "The Name of the Wind", author: "Patrick Rothfuss", genre: "fantasy", year: 2007, pages: 662, rating: 4.7,
      synopsis: "A legendary figure living under a false name tells an inn-keeper the true story of his rise from a traveling performer's son to the most notorious man in the world.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780756404079-L.jpg?default=false" },
    { title: "Pride and Prejudice", author: "Jane Austen", genre: "classic", year: 1813, pages: 279, rating: 4.9,
      synopsis: "In a small English town, sharp-tongued Elizabeth Bennet clashes with the proud Mr. Darcy, testing what pride, prejudice, and first impressions really cost.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg?default=false" },
    { title: "Project Hail Mary", author: "Andy Weir", genre: "scifi", year: 2021, pages: 496, rating: 4.8,
      synopsis: "A lone astronaut wakes with no memory aboard a spacecraft on a last-ditch mission to save Earth, and has to piece together who he is and what's at stake.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780593135204-L.jpg?default=false" },
    { title: "Moby-Dick", author: "Herman Melville", genre: "classic", year: 1851, pages: 635, rating: 4.3,
      synopsis: "Ishmael signs aboard the whaling ship Pequod, commanded by the obsessed Captain Ahab, whose hunt for a single white whale becomes a hunt for meaning itself.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780142437247-L.jpg?default=false" },
    { title: "The Silent Patient", author: "Alex Michaelides", genre: "mystery", year: 2019, pages: 336, rating: 4.5,
      synopsis: "A woman shoots her husband and never speaks again. A criminal psychotherapist becomes obsessed with uncovering the reason for her silence.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781250301697-L.jpg?default=false" },
    { title: "Jane Eyre", author: "Charlotte Bronte", genre: "classic", year: 1847, pages: 507, rating: 4.8,
      synopsis: "An orphaned governess takes a post at Thornfield Hall, where a brooding master and a house full of secrets slowly rearrange her sense of what she's owed.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780141441146-L.jpg?default=false" },
    { title: "Mistborn: The Final Empire", author: "Brandon Sanderson", genre: "fantasy", year: 2006, pages: 541, rating: 4.6,
      synopsis: "In a world blanketed in ash under an immortal tyrant's rule, a street thief with rare magical abilities is recruited into a heist meant to topple an empire.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780765311788-L.jpg?default=false" },
    { title: "The Seven Husbands of Evelyn Hugo", author: "Taylor Jenkins Reid", genre: "romance", year: 2017, pages: 400, rating: 4.7,
      synopsis: "A reclusive Hollywood icon finally tells her life story to an unknown journalist, revealing the truth behind her seven marriages and the career built on secrets.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781501161933-L.jpg?default=false" },
    { title: "Frankenstein", author: "Mary Shelley", genre: "classic", year: 1818, pages: 280, rating: 4.4,
      synopsis: "Victor Frankenstein's triumphant experiment abandons him the moment it opens its eyes, setting off a pursuit that will cost him everyone he loves.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780141439471-L.jpg?default=false" },
    { title: "Gone Girl", author: "Gillian Flynn", genre: "mystery", year: 2012, pages: 419, rating: 4.4,
      synopsis: "On the morning of his fifth wedding anniversary, a man's wife disappears, and the case against him builds as the truth proves far stranger than anyone suspects.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780307588364-L.jpg?default=false" },
    { title: "The Left Hand of Darkness", author: "Ursula K. Le Guin", genre: "scifi", year: 1969, pages: 304, rating: 4.3,
      synopsis: "An envoy sent to a wintry planet whose inhabitants have no fixed gender must navigate politics and survival in a society built on entirely different terms than his own.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780441478125-L.jpg?default=false" },
    { title: "Dracula", author: "Bram Stoker", genre: "classic", year: 1897, pages: 418, rating: 4.5,
      synopsis: "A young solicitor's visit to a remote Transylvanian castle unravels into a continent-spanning fight against something old, patient, and very hungry.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780141439846-L.jpg?default=false" },
    { title: "Atomic Habits", author: "James Clear", genre: "nonfiction", year: 2018, pages: 320, rating: 4.8,
      synopsis: "A practical guide to how tiny, consistent changes in behavior compound into remarkable results, and why systems matter more than goals.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg?default=false" },
    { title: "Beach Read", author: "Emily Henry", genre: "romance", year: 2020, pages: 361, rating: 4.3,
      synopsis: "A heartbroken romance novelist and a literary writer with crippling writer's block, now next-door neighbors, agree to swap genres for the summer.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9781984806734-L.jpg?default=false" },
    { title: "The Odyssey", author: "Homer", genre: "classic", year: 700, pages: 541, rating: 4.6,
      synopsis: "Ten years after the fall of Troy, Odysseus fights monsters, gods, and his own pride on a long, humbling road home.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780140268867-L.jpg?default=false" },
    { title: "The Thursday Murder Club", author: "Richard Osman", genre: "mystery", year: 2020, pages: 345, rating: 4.3,
      synopsis: "Four retirees in a peaceful retirement village meet weekly to investigate cold cases, until a real murder on their doorstep gives them a live case to solve.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780241425442-L.jpg?default=false" },
    { title: "Sapiens: A Brief History of Humankind", author: "Yuval Noah Harari", genre: "nonfiction", year: 2011, pages: 443, rating: 4.6,
      synopsis: "A sweeping account of how Homo sapiens came to dominate the planet, tracing the cognitive, agricultural, and scientific revolutions that shaped human history.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg?default=false" },
    { title: "The Hating Game", author: "Sally Thorne", genre: "romance", year: 2016, pages: 384, rating: 4.2,
      synopsis: "Two rival executive assistants locked in an escalating office feud discover the line between hatred and something else entirely is thinner than either expected.",
      cover_url: "https://covers.openlibrary.org/b/isbn/9780062439598-L.jpg?default=false" },
  ];

  db.exec("BEGIN");
  for (const row of books) insertBook.run(row);
  db.exec("COMMIT");

  const DEMO_PASSWORD_HASH = hashPassword("reader123");
  const insertProfile = db.prepare(`INSERT INTO profiles (name, avatar_initials, password_hash) VALUES (?, ?, ?)`);
  const p1 = insertProfile.run("Alex", "AK", DEMO_PASSWORD_HASH).lastInsertRowid;
  const p2 = insertProfile.run("Guest", "GT", DEMO_PASSWORD_HASH).lastInsertRowid;

  const insertHistory = db.prepare(`
    INSERT INTO reading_history (profile_id, book_id, status, progress, last_read_at)
    VALUES (?, ?, ?, ?, datetime('now', ?))
  `);
  insertHistory.run(p1, 1, "reading", 62, "-1 hours");
  insertHistory.run(p1, 6, "reading", 41, "-2 days");
  insertHistory.run(p1, 2, "completed", 100, "-9 days");
  insertHistory.run(p1, 9, "completed", 100, "-20 days");

  // A third profile that overlaps with Alex on one book but branches into
  // other genres too. This is what gives the collaborative-filtering part
  // of the recommendation engine something real to work with — without at
  // least two profiles sharing a book, "readers like you" has no signal.
  const p3 = insertProfile.run("Priya", "PN", DEMO_PASSWORD_HASH).lastInsertRowid;
  insertHistory.run(p3, 1, "completed", 100, "-5 days");   // shared with Alex: The Midnight Cartographer
  insertHistory.run(p3, 7, "reading", 30, "-1 days");      // The Ferrous Garden (scifi)
  insertHistory.run(p3, 8, "completed", 100, "-10 days");  // A Quiet Kind of Ruin (romance)
  insertHistory.run(p3, 18, "wishlist", 0, "-2 days");     // The Cartography of Us (romance)

  console.log(`Seeded ${books.length} books and 3 profiles.`);

  const insertActivity = db.prepare(`
    INSERT INTO activity_log (profile_id, book_id, created_at)
    VALUES (?, ?, datetime('now', ?))
  `);
  const demoActivity = [
    ["-6 days"], ["-6 days"], ["-5 days"], ["-4 days"], ["-4 days"], ["-4 days"],
    ["-3 days"], ["-2 days"], ["-2 days"], ["-1 days"], ["-1 days"], ["-1 days"], ["-1 hours"],
  ];
  for (const [offset] of demoActivity) {
    insertActivity.run(p1, 1, offset);
  }
} else {
  console.log(`Database already has ${bookCount} books, skipping seed.`);
}

module.exports = db;