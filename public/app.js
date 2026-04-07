const authPanel = document.getElementById("authPanel");
const authStatus = document.getElementById("authStatus");
const googleButton = document.getElementById("googleButton");
const feedbackPanel = document.getElementById("feedbackPanel");
const sessionChip = document.getElementById("sessionChip");
const sessionAvatar = document.getElementById("sessionAvatar");
const sessionName = document.getElementById("sessionName");
const sessionEmail = document.getElementById("sessionEmail");
const logoutBtn = document.getElementById("logoutBtn");
const appOrigin = window.location.origin;

const form = document.getElementById("feedbackForm");
const formStatus = document.getElementById("formStatus");
const submitBtn = document.getElementById("submitBtn");
const resetBtn = document.getElementById("resetBtn");
const outputs = document.querySelectorAll("output[data-for]");

let googleClientId = "";
let googleButtonRendered = false;

outputs.forEach((output) => {
  if (!form) return;

  const field = output.dataset.for;
  const input = form.elements[field];
  if (!input) return;

  input.addEventListener("input", (event) => {
    output.value = event.target.value;
    output.textContent = event.target.value;
  });
});

if (form && formStatus && submitBtn && resetBtn) {
  resetBtn.addEventListener("click", () => {
    form.reset();
    outputs.forEach((output) => {
      output.value = 4;
      output.textContent = 4;
    });
    setStatus("", "");
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      setStatus("Please complete the required fields before submitting.", "error");
      return;
    }

    setStatus("Submitting feedback...", "");
    submitBtn.disabled = true;

    const payload = {
      reviewerName: form.reviewerName.value.trim(),
      reviewerRole: form.reviewerRole.value,
      overallRating: Number(form.overallRating.value),
      innovationRating: Number(form.innovationRating.value),
      impactRating: Number(form.impactRating.value),
      uxRating: Number(form.uxRating.value),
      technicalRating: Number(form.technicalRating.value),
      additionalComments: form.additionalComments.value.trim(),
      consentToShowcase: Boolean(form.consentToShowcase.checked),
    };

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.message || "Submission failed");
      }

      setStatus("Feedback submitted successfully. Thank you for your review.", "success");
      form.reset();
      outputs.forEach((output) => {
        output.value = 4;
        output.textContent = 4;
      });
    } catch (error) {
      setStatus(error.message || "Unable to submit feedback right now.", "error");
    } finally {
      submitBtn.disabled = false;
    }
  });
}

logoutBtn?.addEventListener("click", async () => {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
  } finally {
    showAuthPanel();
    setAuthStatus("Signed out. Choose another Google account to continue.", "");
  }
});

async function initAuth() {
  try {
    const [configResponse, sessionResponse] = await Promise.all([
      fetch("/api/auth/config", { credentials: "include" }),
      fetch("/api/auth/me", { credentials: "include" }),
    ]);

    const configJson = await configResponse.json();
    const sessionJson = await sessionResponse.json();

    googleClientId = configJson?.googleClientId || "";

    if (sessionJson?.authenticated && sessionJson.user) {
      showFeedbackPanel(sessionJson.user);
      return;
    }

    showAuthPanel();
  } catch (_error) {
    showAuthPanel();
    setAuthStatus(
      `Authentication is unavailable right now. Check the Google OAuth client for ${appOrigin}.`,
      "error"
    );
  }
}

function showAuthPanel() {
  if (authPanel) authPanel.hidden = false;
  if (feedbackPanel) feedbackPanel.hidden = true;
  if (sessionChip) sessionChip.hidden = true;
  if (form) form.reset();
  outputs.forEach((output) => {
    output.value = 4;
    output.textContent = 4;
  });
  renderGoogleButton();
}

function showFeedbackPanel(user) {
  if (authPanel) authPanel.hidden = true;
  if (feedbackPanel) feedbackPanel.hidden = false;
  if (sessionChip) sessionChip.hidden = false;

  if (sessionName) sessionName.textContent = user.name || "Google user";
  if (sessionEmail) sessionEmail.textContent = user.email || "";
  if (sessionAvatar) {
    sessionAvatar.src = user.picture || "logo.svg";
    sessionAvatar.alt = user.name ? `${user.name} avatar` : "Signed in user avatar";
  }

  if (form?.reviewerName && !form.reviewerName.value) {
    form.reviewerName.value = user.name || "";
  }
}

function renderGoogleButton() {
  if (googleButtonRendered || !googleButton || authPanel?.hidden || !googleClientId) {
    if (!googleClientId && authStatus) {
      setAuthStatus("Google login is not configured. Add GOOGLE_CLIENT_ID and AUTH_JWT_SECRET to .env.", "error");
    }
    return;
  }

  if (!window.google?.accounts?.id) {
    window.setTimeout(renderGoogleButton, 100);
    return;
  }

  google.accounts.id.initialize({
    client_id: googleClientId,
    callback: handleGoogleCredential,
    cancel_on_tap_outside: false,
    auto_select: false,
  });

  const width = Math.min(googleButton.clientWidth || 360, 390);
  google.accounts.id.renderButton(googleButton, {
    theme: "outline",
    size: "large",
    shape: "pill",
    width,
    text: "signin_with",
  });
  google.accounts.id.prompt();
  googleButtonRendered = true;
}

async function handleGoogleCredential(response) {
  try {
    setAuthStatus("Verifying your Google account...", "");

    const authResponse = await fetch("/api/auth/google", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential }),
    });

    const result = await authResponse.json();

    if (!authResponse.ok || !result.ok) {
      throw new Error(result.message || "Google sign-in failed");
    }

    setAuthStatus("Login successful. Loading the feedback form...", "success");
    showFeedbackPanel(result.user);
  } catch (error) {
    setAuthStatus(error.message || "Google sign-in failed", "error");
    googleButtonRendered = false;
    if (googleButton) {
      googleButton.innerHTML = "";
    }
    renderGoogleButton();
  }
}

function setAuthStatus(message, type) {
  if (!authStatus) return;
  authStatus.textContent = message;
  authStatus.className = `status auth-status ${type}`;
}

function setStatus(message, type) {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.className = `status ${type}`;
}

initAuth();
