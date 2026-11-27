const crypto = require("crypto");

// scrypt is built into Node's crypto module -- no npm package, no native
// compilation needed (we already hit that problem once with better-sqlite3,
// no reason to risk it again for something this easy to avoid).
//
// Password is stored as a single "salt:hash" string in one TEXT column,
// so nothing extra needs to change in the schema.

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const candidate = crypto.scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(hash, "hex");
  // timing-safe comparison so login can't be brute-forced via response-time
  // differences; lengths must match first or timingSafeEqual itself throws
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

// Express middleware: reads `Authorization: Bearer <token>`, looks it up in
// the sessions table, and attaches the authenticated profile's id to the
// request. Rejects with 401 if the token is missing or unknown.
function requireAuth(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Not logged in" });

    const session = db.prepare("SELECT profile_id FROM sessions WHERE token = ?").get(token);
    if (!session) return res.status(401).json({ error: "Session expired or invalid, please log in again" });

    req.profileId = session.profile_id;
    next();
  };
}

module.exports = { hashPassword, verifyPassword, generateToken, requireAuth, requireOwnProfile };

// Extra check for routes like /api/history/:profileId — confirms the
// logged-in profile (from the token) matches the profile whose data is
// being requested, so one account can't read another's data just by
// changing the id in the URL.
function requireOwnProfile(req, res, next) {
  if (Number(req.params.profileId) !== req.profileId) {
    return res.status(403).json({ error: "You can only access your own data" });
  }
  next();
}