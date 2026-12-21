import { siteContent } from "../config/siteContent";
import BinaryBackground from "../components/BinaryBackground";

const styles = {
  section: "public-section mx-auto max-w-7xl",
  header: "mx-auto mb-8 max-w-2xl text-center sm:mb-10",
  heading: "type-page-title",
  description: "mt-4 type-section-copy",
  grid: "mx-auto grid max-w-3xl gap-5 sm:grid-cols-2 sm:gap-7",
  card: "feature-card group text-center transition-colors hover:border-accent/40",
  portrait:
    "relative grid min-h-(--site-developer-portrait-height) place-items-center overflow-hidden rounded-xl border border-accent/15 bg-field/70",
  ring: "pointer-events-none absolute size-27 rounded-full border border-dashed border-accent/35 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-110",
  initials:
    "grid size-19 place-items-center rounded-full border border-accent/25 bg-accent/10 text-2xl font-semibold text-accent",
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
        <Heading id="about-heading" className={styles.heading}>
          {siteContent.about.heading}
        </Heading>
        <p className={styles.description}>{siteContent.about.description}</p>
      </header>

      <ul className={styles.grid}>
        {siteContent.about.developers.map(({ name, initials, role }) => (
          <li key={name} className={styles.card}>
            <div aria-hidden="true" className={styles.portrait}>
              <span className={styles.ring} />
              <span className={styles.initials}>{initials}</span>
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
      <BinaryBackground spacing={20} radius={200} />
      <div className="relative z-10">
        <AboutContent />
      </div>
    </div>
  );
}
