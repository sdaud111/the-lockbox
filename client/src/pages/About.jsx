import { siteContent } from "../config/siteContent";
import InitialsAvatar from "../components/InitialsAvatar";

const styles = {
  section: "public-section mx-auto max-w-7xl",
  header: "mx-auto mb-8 max-w-2xl text-center sm:mb-10",
  description: "mt-4 type-section-copy",
  grid: "mx-auto grid max-w-3xl gap-5 sm:grid-cols-2 sm:gap-7",
  card: "feature-card group text-center transition-colors hover:border-accent/40",
  portrait:
    "relative grid min-h-(--site-developer-portrait-height) place-items-center overflow-hidden rounded-xl border border-accent/15 bg-field/70",
};

// Explains the Lockbox project and its approach to file sharing.
export function AboutContent({ embedded = false }) {
  const Heading = embedded ? "h2" : "h1";
  const CardHeading = embedded ? "h3" : "h2";

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className={styles.section}
    >
      <header className={styles.header}>
        <Heading
          id="about-heading"
          className={embedded ? "type-page-title" : "type-route-title"}
        >
          {siteContent.about.heading}
        </Heading>
        <p className={styles.description}>{siteContent.about.description}</p>
      </header>

      <ul className={styles.grid}>
        {siteContent.about.developers.map(({ name, initials, role }) => (
          <li key={name} className={styles.card}>
            <div aria-hidden="true" className={styles.portrait}>
              <InitialsAvatar initials={initials} />
            </div>
            <CardHeading className="type-card-title mt-6">{name}</CardHeading>
            <p className="mt-2 font-medium text-accent">{role}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Displays the project overview on its standalone route.
export default function About() {
  return (
    <div className="relative isolate flex-1 text-foreground">
      <div className="relative z-10">
        <AboutContent />
      </div>
    </div>
  );
}
