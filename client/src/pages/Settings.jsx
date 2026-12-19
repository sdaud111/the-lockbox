import { siteContent } from "../config/siteContent";
import ThemeToggle from "../components/ThemeToggle";

const { settings } = siteContent;

const styles = {
  page: "public-section mx-auto w-full max-w-3xl",
  heading: "mb-8 type-page-title",
  panel: "rounded-2xl border border-foreground/10 bg-panel/65 p-6 sm:p-8",
};

// Shows the site's appearance settings.
export default function Settings() {
  return (
    <section aria-labelledby="settings-heading" className={styles.page}>
      <h1 id="settings-heading" className={styles.heading}>
        {settings.heading}
      </h1>

      <div className={styles.panel}>
        <ThemeToggle />
      </div>
    </section>
  );
}
