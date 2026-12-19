import { useEffect, useState } from "react";
import { getInitialTheme, applyTheme } from "../utils/theme";
import { siteContent } from "../config/siteContent";

// Presents the target appearance for the theme toggle.
export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(getInitialTheme);
  const option = isDark
    ? siteContent.settings.switchToLight
    : siteContent.settings.switchToDark;

  useEffect(() => {
    applyTheme(isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  function toggleTheme() {
    setIsDark((prev) => !prev);
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="rounded-lg bg-panel px-4 py-2 text-foreground transition-colors hover:bg-foreground/10"
      aria-label={option.label}
    >
      {option.text}
    </button>
  );
}
