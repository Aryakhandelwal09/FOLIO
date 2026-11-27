// A hybrid recommendation engine.
//
// It combines three signals, each producing a 0-1 score per candidate book,
// then blends them with fixed weights into one final ranking:
//
//   1. CONTENT-BASED  (weight 0.50) — genre affinity built from this
//      profile's own reading history. Reading a fantasy book to completion
//      says more about your taste than merely wishlisting one, so status
//      is weighted, not just counted.
//
//   2. COLLABORATIVE   (weight 0.35) — "readers like you also read this."
//      Finds other profiles who share at least one book with you, then
//      looks at what else those profiles have read, weighted by how much
//      overlap you have with them.
//
//   3. POPULARITY       (weight 0.15) — the book's own global rating, used
//      as a light tiebreaker so a totally obscure genre match doesn't
//      outrank an excellent book with slightly less affinity.
//
// A brand-new profile with no history yet has no signal for (1) or (2), so
// it falls back to pure popularity — the same "cold start" problem every
// real recommender system has to handle.

const STATUS_WEIGHT = { completed: 3, reading: 1.5, wishlist: 0.5 };

function getRecommendations(db, profileId, limit = 10) {
  const history = db.prepare(`
    SELECT rh.book_id, rh.status, rh.progress, b.genre
    FROM reading_history rh
    JOIN books b ON b.id = rh.book_id
    WHERE rh.profile_id = ?
  `).all(profileId);

  const readBookIds = new Set(history.map(h => h.book_id));

  // ---------- cold start: no history yet ----------
  if (history.length === 0) {
    return db.prepare(`SELECT * FROM books ORDER BY rating DESC LIMIT ?`).all(limit)
      .map(b => ({ ...b, score: Number((b.rating / 5).toFixed(3)), reason: "Highly rated, start here" }));
  }

  const allBooks = db.prepare(`SELECT * FROM books`).all();
  const candidates = allBooks.filter(b => !readBookIds.has(b.id));

  // ---------- 1. content-based: genre affinity ----------
  const genreWeights = {};
  for (const h of history) {
    const statusWeight = STATUS_WEIGHT[h.status] ?? 1;
    const progressBoost = h.status === "reading" ? h.progress / 100 : 0;
    genreWeights[h.genre] = (genreWeights[h.genre] || 0) + statusWeight + progressBoost;
  }

  const contentScores = {};
  for (const b of candidates) {
    contentScores[b.id] = genreWeights[b.genre] || 0;
  }

  // ---------- 2. collaborative: co-occurrence with other profiles ----------
  // Step A: find neighbor profiles and how much history they share with me.
  const neighbors = db.prepare(`
    SELECT rh2.profile_id AS neighbor_id, COUNT(*) AS overlap
    FROM reading_history rh1
    JOIN reading_history rh2
      ON rh2.book_id = rh1.book_id AND rh2.profile_id != rh1.profile_id
    WHERE rh1.profile_id = ?
    GROUP BY rh2.profile_id
  `).all(profileId);

  // Step B: for each neighbor, pull what else they've read/wishlisted and
  // credit those books, scaled by how much that neighbor overlaps with me.
  const collaborativeScores = {};
  const neighborHistoryStmt = db.prepare(`SELECT book_id, status FROM reading_history WHERE profile_id = ?`);
  for (const neighbor of neighbors) {
    const neighborHistory = neighborHistoryStmt.all(neighbor.neighbor_id);
    for (const nh of neighborHistory) {
      if (readBookIds.has(nh.book_id)) continue;
      const statusWeight = STATUS_WEIGHT[nh.status] ?? 1;
      collaborativeScores[nh.book_id] =
        (collaborativeScores[nh.book_id] || 0) + neighbor.overlap * statusWeight;
    }
  }

  // ---------- combine, normalizing each signal to 0-1 first ----------
  // Normalizing matters: content scores and collaborative scores live on
  // completely different scales (one is genre-weight sums, the other is
  // overlap-counts times status-weights). Without normalizing, whichever
  // signal happens to produce bigger raw numbers would always win.
  const maxContent = Math.max(1, ...Object.values(contentScores));
  const maxCollab = Math.max(0, ...Object.values(collaborativeScores));

  const scored = candidates.map(b => {
    const content = (contentScores[b.id] || 0) / maxContent;
    const collaborative = maxCollab > 0 ? (collaborativeScores[b.id] || 0) / maxCollab : 0;
    const popularity = b.rating / 5;

    const finalScore = content * 0.5 + collaborative * 0.35 + popularity * 0.15;

    let reason = "Popular pick";
    if (content > 0 && content >= collaborative) reason = `Because you read ${b.genre}`;
    else if (collaborative > 0) reason = "Readers like you also enjoyed this";

    return { ...b, score: Number(finalScore.toFixed(3)), reason };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

module.exports = { getRecommendations };
