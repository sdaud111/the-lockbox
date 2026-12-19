import { useEffect, useState } from "react";
import { getInitialTheme, applyTheme, saveTheme } from "../utils/theme";
import { siteContent } from "../config/siteContent";

const { settings } = siteContent;

const styles = {
  options: "mt-5 grid gap-4 sm:grid-cols-2",
  option:
    "flex cursor-pointer items-center gap-3 rounded-xl border border-foreground/15 bg-field/60 px-4 py-4 transition-colors hover:border-accent/50 focus-within:ring-2 focus-within:ring-accent has-checked:border-accent has-checked:bg-accent/10 motion-reduce:transition-none",
};

// Applies and saves the appearance selected in Settings.
export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(getInitialTheme);
  const selectedTheme = isDark ? "dark" : "light";

  useEffect(() => {
    applyTheme(isDark);
  }, [isDark]);

  // Persists the theme when the visitor makes a choice.
  function selectTheme(value) {
    const nextIsDark = value === "dark";
    setIsDark(nextIsDark);
    saveTheme(nextIsDark);
  }

  return (
    <fieldset aria-describedby="appearance-note">
      <legend className="text-xl font-semibold">{settings.appearance}</legend>
      <p id="appearance-note" className="type-card-copy mt-2">
        {settings.appearanceNote}
      </p>
      <div className={styles.options}>
        {settings.options.map(({ label, value, icon: Icon }) => (
          <label key={value} className={styles.option}>
            <Icon aria-hidden="true" className="text-lg text-accent" />
            <span className="flex-1">{label}</span>
            <input
              type="radio"
              name="appearance"
              value={value}
              checked={value === selectedTheme}
              onChange={() => selectTheme(value)}
              className="size-4 accent-accent"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
