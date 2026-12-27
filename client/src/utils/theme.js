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
