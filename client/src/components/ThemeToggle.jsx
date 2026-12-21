import { useEffect, useState } from "react";
import { getInitialTheme, applyTheme, saveTheme } from "../utils/theme";
import { siteContent } from "../config/siteContent";
import Button from "./Button";

const { settings } = siteContent;

// Switches between light and dark mode and saves the choice.
export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(getInitialTheme);
  const { label, icon: Icon } = isDark ? settings.lightMode : settings.darkMode;

  useEffect(() => {
    applyTheme(isDark);
  }, [isDark]);

  // Applies the opposite of the current theme.
  function toggleTheme() {
    const nextIsDark = !isDark;
    setIsDark(nextIsDark);
    saveTheme(nextIsDark);
  }

  return (
    <Button variant="plain" compact icon={<Icon />} onClick={toggleTheme}>
      {label}
    </Button>
  );
}
