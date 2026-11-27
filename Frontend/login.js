// If there's already a session, skip straight past the login screen.
if (getToken() && getStoredProfile()) {
  window.location.href = "index.html";
}

let mode = "login"; // or "signup"

const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const submitBtn = document.getElementById("submitBtn");
const passwordInput = document.getElementById("passwordInput");
const errorEl = document.getElementById("loginError");
const form = document.getElementById("authForm");

function setMode(newMode) {
  mode = newMode;
  loginTab.classList.toggle("active", mode === "login");
  signupTab.classList.toggle("active", mode === "signup");
  submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
  passwordInput.autocomplete = mode === "login" ? "current-password" : "new-password";
  errorEl.textContent = "";
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  submitBtn.disabled = true;

  const name = document.getElementById("nameInput").value.trim();
  const password = passwordInput.value;

  try {
    const result = mode === "login"
      ? await Api.login(name, password)
      : await Api.signup(name, password);

    setToken(result.token);
    setStoredProfile(result.profile);
    window.location.href = "index.html";
  } catch (err) {
    errorEl.textContent = err.message;
    submitBtn.disabled = false;
  }
});