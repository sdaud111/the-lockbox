import { siteContent } from "../config/siteContent";
import ThemeToggle from "../components/ThemeToggle";
import SignoutButton from "../components/SignoutButton";
import { useAuth } from "../context/useAuth";

const { settings } = siteContent;

const styles = {
  page: "public-section mx-auto w-full max-w-3xl",
  heading: "mb-8 type-route-title",
  panel:
    "flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-foreground/10 bg-panel/65 p-6 sm:p-8",
};

// Shows appearance settings and the sign-out action for signed-in users.
export default function Settings() {
  const { user } = useAuth();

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
