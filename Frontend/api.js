const API_BASE = "http://localhost:4000/api";

const GENRES = {
  fantasy:    { label: "Fantasy",            bg: "#3B2E1F" },
  scifi:      { label: "Science fiction",    bg: "#1F2E33" },
  mystery:    { label: "Mystery",            bg: "#2A1A1A" },
  classic:    { label: "Classic",            bg: "#22201A" },
  romance:    { label: "Romance",            bg: "#3A1F26" },
  nonfiction: { label: "Nonfiction",         bg: "#1E241C" },
};

// ---------- auth / session storage ----------

function getToken() {
  return localStorage.getItem("folio_token");
}
function setToken(token) {
  localStorage.setItem("folio_token", token);
}
function clearToken() {
  localStorage.removeItem("folio_token");
  localStorage.removeItem("folio_profile");
}
function getStoredProfile() {
  const raw = localStorage.getItem("folio_profile");
  return raw ? JSON.parse(raw) : null;
}
function setStoredProfile(profile) {
  localStorage.setItem("folio_profile", JSON.stringify(profile));
}
function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Call at the top of every page that requires login. Redirects to the login
// screen if there's no session, and returns the logged-in profile otherwise.
function requireLogin() {
  const profile = getStoredProfile();
  const token = getToken();
  if (!profile || !token) {
    window.location.href = "login.html";
    return null;
  }
  return profile;
}

async function logoutAndRedirect() {
  try {
    await fetch(`${API_BASE}/auth/logout`, { method: "POST", headers: authHeaders() });
  } catch (e) { /* logging out client-side regardless of network state */ }
  clearToken();
  window.location.href = "login.html";
}

// ---------- API client ----------

const Api = {
  async signup(name, password) {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Signup failed");
    return data;
  },
  async login(name, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    return data;
  },
  async getProfiles() {
    const res = await fetch(`${API_BASE}/profiles`);
    return res.json();
  },
  async getBooks(search = "") {
    const url = search ? `${API_BASE}/books?search=${encodeURIComponent(search)}` : `${API_BASE}/books`;
    const res = await fetch(url);
    return res.json();
  },
  async getHistory(profileId) {
    const res = await fetch(`${API_BASE}/history/${profileId}`, { headers: authHeaders() });
    if (res.status === 401) { clearToken(); window.location.href = "login.html"; return []; }
    return res.json();
  },
  async getStats(profileId) {
    const res = await fetch(`${API_BASE}/history/${profileId}/stats`, { headers: authHeaders() });
    if (res.status === 401) { clearToken(); window.location.href = "login.html"; return {}; }
    return res.json();
  },
  async getActivity(profileId) {
    const res = await fetch(`${API_BASE}/history/${profileId}/activity`, { headers: authHeaders() });
    if (res.status === 401) { clearToken(); window.location.href = "login.html"; return []; }
    return res.json();
  },
  async getRecommendations(profileId) {
    const res = await fetch(`${API_BASE}/recommendations/${profileId}`, { headers: authHeaders() });
    if (res.status === 401) { clearToken(); window.location.href = "login.html"; return []; }
    return res.json();
  },
  async updateHistory(profileId, bookId, status, progress) {
    const res = await fetch(`${API_BASE}/history`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ book_id: bookId, status, progress }),
    });
    return res.json();
  },
};