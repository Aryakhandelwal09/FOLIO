// ---------- reading companion mascot ----------
// A small owl that blinks and bobs gently. Used as a static illustration in
// the dashboard sidebar, and as an animated, walking companion in the
// reader screen (see reader.js for the walking behavior).
function mascotSVG(size = 48) {
  return `
  <svg class="mascot-svg" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="32" cy="58" rx="14" ry="3" fill="rgba(0,0,0,0.25)"/>
    <path d="M32 6C18 6 12 18 12 30c0 14 8 24 20 24s20-10 20-24C52 18 46 6 32 6Z" fill="var(--gold)"/>
    <path d="M14 22c-4-2-8-1-9 3 3 2 7 2 10-1Z" fill="var(--gold)"/>
    <path d="M50 22c4-2 8-1 9 3-3 2-7 2-10-1Z" fill="var(--gold)"/>
    <circle cx="24" cy="28" r="8" fill="var(--bg-raised)"/>
    <circle cx="40" cy="28" r="8" fill="var(--bg-raised)"/>
    <circle class="mascot-eye" cx="24" cy="28" r="4" fill="var(--ink,#14110D)"/>
    <circle class="mascot-eye" cx="40" cy="28" r="4" fill="var(--ink,#14110D)"/>
    <path d="M29 36l3 4 3-4Z" fill="var(--leather)"/>
    <path d="M20 46c6 4 18 4 24 0-2 6-8 9-12 9s-10-3-12-9Z" fill="var(--leather)"/>
  </svg>`;
}

// ---------- generated abstract cover art ----------
// For the invented demo titles (no real book, so no real cover photo could
// ever exist for them), this renders original abstract art instead of a
// flat color block -- layered soft shapes in genre-appropriate tones,
// seeded by the book's title so it's unique per book but stable across
// reloads.

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function hslShift(baseHex, hueShift, satMul, lightMul) {
  // quick hex -> hsl-ish shift without a full color library
  const r = parseInt(baseHex.slice(1, 3), 16) / 255;
  const g = parseInt(baseHex.slice(3, 5), 16) / 255;
  const b = parseInt(baseHex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  h = (h * 360 + hueShift + 360) % 360;
  s = Math.min(1, s * satMul);
  l = Math.min(0.85, Math.max(0.08, l * lightMul));
  return `hsl(${h.toFixed(0)}, ${(s * 100).toFixed(0)}%, ${(l * 100).toFixed(0)}%)`;
}

function coverBackground(book, baseColor) {
  const seed = hashString(book.title);
  const rand = (n, salt) => ((seed * (salt + 1)) % 997) / 997 * n;

  const blob1 = hslShift(baseColor, 20 + rand(30, 1), 1.3, 1.6);
  const blob2 = hslShift(baseColor, -25 - rand(25, 2), 1.2, 1.3);
  const x1 = 20 + rand(60, 3), y1 = 15 + rand(50, 4);
  const x2 = 20 + rand(60, 5), y2 = 40 + rand(50, 6);

  return `
    radial-gradient(circle at ${x1}% ${y1}%, ${blob1} 0%, transparent 55%),
    radial-gradient(circle at ${x2}% ${y2}%, ${blob2} 0%, transparent 60%),
    ${baseColor}
  `;
}

// Populated by api.js's GENRES import; kept here for use without a circular
// dependency when this file is loaded standalone.
function coverStyleFor(book, genreBg) {
  if (book.cover_url) return "";
  return `background: ${coverBackground(book, genreBg)};`;
}


// ---------- genre-based avatars ----------
function getAvatarForGenre(genre) {
  const avatars = {
    fantasy: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#3B2E1F"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><circle cx="26" cy="22" r="2" fill="#14110D"/><circle cx="38" cy="22" r="2" fill="#14110D"/><path d="M28 28l2 3-2 3M36 28l-2 3 2 3" stroke="#14110D" stroke-width="1.5" stroke-linecap="round"/></svg>',
    scifi: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#1F2E33"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><rect x="24" y="20" width="4" height="8" fill="#14110D" rx="1"/><rect x="36" y="20" width="4" height="8" fill="#14110D" rx="1"/><circle cx="28" cy="28" r="1.5" fill="#1F2E33"/><circle cx="36" cy="28" r="1.5" fill="#1F2E33"/></svg>',
    mystery: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#2A1A1A"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><circle cx="26" cy="22" r="2.5" fill="#14110D"/><circle cx="38" cy="22" r="2.5" fill="#14110D"/><path d="M30 29c0 1 1 2 2 2s2-1 2-2" stroke="#14110D" stroke-width="1.5" stroke-linecap="round"/></svg>',
    classic: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#22201A"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><circle cx="26" cy="22" r="2" fill="#14110D"/><circle cx="38" cy="22" r="2" fill="#14110D"/><path d="M28 27h8M28 30h8M28 33h6" stroke="#14110D" stroke-width="1" stroke-linecap="round"/></svg>',
    romance: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#3A1F26"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><circle cx="26" cy="22" r="2" fill="#14110D"/><circle cx="38" cy="22" r="2" fill="#14110D"/><path d="M24 29l4 3 4-3M24 32l4 3 4-3" stroke="#14110D" stroke-width="1.5" stroke-linecap="round"/></svg>',
    nonfiction: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="30" fill="#1E241C"/><circle cx="32" cy="24" r="12" fill="#E0BE4F"/><path d="M20 38c0-6 5-10 12-10s12 4 12 10v14H20Z" fill="#E0BE4F"/><circle cx="26" cy="22" r="2" fill="#14110D"/><circle cx="38" cy="22" r="2" fill="#14110D"/><rect x="26" y="27" width="12" height="8" fill="none" stroke="#14110D" stroke-width="1.5" rx="1"/><line x1="28" y1="27" x2="28" y2="35" stroke="#14110D" stroke-width="1"/><line x1="30" y1="27" x2="30" y2="35" stroke="#14110D" stroke-width="1"/></svg>',
  };
  return avatars[genre] || avatars.classic;
}
