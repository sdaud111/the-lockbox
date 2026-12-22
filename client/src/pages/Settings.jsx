import { useState } from "react";
import { FiCheck } from "react-icons/fi";
import { siteContent } from "../config/siteContent";
import ThemeToggle from "../components/ThemeToggle";
import SignoutButton from "../components/SignoutButton";
import { useAuth } from "../context/useAuth";
import { getInitialAccent, saveAccent } from "../utils/theme";

const { settings } = siteContent;

const styles = {
  page: "public-section mx-auto w-full max-w-3xl",
  heading: "mb-8 type-route-title",
  panel:
    "flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-foreground/10 bg-panel/65 p-6 sm:p-8",
  accentOption:
    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-foreground/15 bg-field px-3.5 text-sm font-semibold text-muted transition-colors hover:border-accent/50 has-checked:border-accent has-checked:bg-accent/10 has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent motion-reduce:transition-none",
};

// Shows appearance settings and the sign-out action for signed-in users.
export default function Settings() {
  const { user } = useAuth();
  const [accent, setAccent] = useState(getInitialAccent);

  // Updates both the selected swatch and the shared site palette.
  function changeAccent(event) {
    const nextAccent = event.currentTarget.value;
    setAccent(nextAccent);
    saveAccent(nextAccent);
  }

  return (
    <section aria-labelledby="settings-heading" className={styles.page}>
      <h1 id="settings-heading" className={styles.heading}>
        {settings.heading}
      </h1>

      <section aria-labelledby="appearance-heading" className={styles.panel}>
        <div>
          <h2 id="appearance-heading" className="type-card-title">
            {settings.appearance}
          </h2>
          <p className="type-card-copy mt-1">{settings.appearanceNote}</p>
        </div>
        <ThemeToggle />
      </section>

      <section
        aria-labelledby="accent-heading"
        className={`${styles.panel} mt-5`}
      >
        <div>
          <h2 id="accent-heading" className="type-card-title">
            {settings.accent}
          </h2>
          <p className="type-card-copy mt-1">{settings.accentNote}</p>
        </div>
        <div
          role="radiogroup"
          aria-labelledby="accent-heading"
          className="grid grid-cols-2 gap-2"
        >
          {settings.accentOptions.map(({ value, label }) => (
            <label key={value} className={styles.accentOption}>
              <input
                className="sr-only"
                type="radio"
                name="accent"
                value={value}
                checked={accent === value}
                onChange={changeAccent}
              />
              <span
                aria-hidden="true"
                className="accent-swatch size-3.5 shrink-0 rounded-full border border-foreground/25"
                data-color={value}
              />
              {label}
              <FiCheck
                aria-hidden="true"
                className={`size-4 shrink-0 ${accent === value ? "" : "invisible"}`}
              />
            </label>
          ))}
        </div>
      </section>

      {user && (
        <section
          aria-labelledby="account-heading"
          className={`${styles.panel} mt-5`}
        >
          <h2 id="account-heading" className="type-card-title">
            {settings.account}
          </h2>
          <SignoutButton />
        </section>
      )}
    </section>
  );
}
