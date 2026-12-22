// Resolves the saved theme, with the system preference as the default.
export function getInitialTheme() {
  try {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      return savedTheme === "dark";
    }
  } catch {
    // The system preference is still available when storage is restricted.
  }

  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
}

// Switches the shared root palette for the whole app.
export function applyTheme(isDark) {
  document.documentElement.classList.toggle("dark", isDark);
}

// Saves an explicit theme choice for the next visit.
export function saveTheme(isDark) {
  try {
    localStorage.setItem("theme", isDark ? "dark" : "light");
  } catch {
    // The selected palette can still be used for the current visit.
  }
}

// Reads the palette already applied to the page or saved for this device.
export function getInitialAccent() {
  const appliedAccent = document.documentElement.dataset.accent;
  if (appliedAccent === "blue" || appliedAccent === "green")
    return appliedAccent;

  try {
    return localStorage.getItem("accent") === "blue" ? "blue" : "green";
  } catch {
    return "green";
  }
}

// Applies the accent immediately and saves it independently of light or dark mode.
export function saveAccent(accent) {
  document.documentElement.dataset.accent = accent;
  try {
    localStorage.setItem("accent", accent);
  } catch {
    // The selected accent is still applied for this visit.
  }
}
