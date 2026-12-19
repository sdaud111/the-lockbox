import { siteContent } from "../config/siteContent";
const { settings } = siteContent;

const styles = {
  page: "public-section mx-auto w-full max-w-3xl",
  heading: "mb-8 type-page-title",
  panel: "rounded-2xl border border-foreground/10 bg-panel/65 p-6 sm:p-8",
  options: "mt-5 grid gap-4 sm:grid-cols-2",
  option:
    "flex items-center gap-3 rounded-xl border border-foreground/15 px-4 py-4",
};

// Shows the appearance options while theme switching is pending.
export default function Settings() {
  return (
    <section aria-labelledby="settings-heading" className={styles.page}>
      <h1 id="settings-heading" className={styles.heading}>
        {settings.heading}
      </h1>

      <div className={styles.panel}>
        <fieldset disabled aria-describedby="appearance-note">
          <legend className="text-xl font-semibold">
            {settings.appearance}
          </legend>
          <p id="appearance-note" className="type-card-copy mt-2">
            {settings.appearanceNote}
          </p>
          <div className={styles.options}>
            {settings.options.map(({ label, value, icon: Icon }) => (
              <label key={value} className={styles.option}>
                <Icon aria-hidden="true" className="text-lg text-accent" />
                <span className="flex-1">{label}</span>
                <input type="radio" name="appearance" value={value} />
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
