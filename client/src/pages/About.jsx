import { siteContent } from "../config/siteContent";
import BinaryBackground from "../components/BinaryBackground";

const styles = {
  section: "public-section mx-auto max-w-7xl",
  header: "mx-auto mb-8 max-w-2xl text-center sm:mb-10",
  heading: "type-page-title",
  description: "mt-4 type-section-copy",
  grid: "grid gap-5 md:grid-cols-3",
  card: "feature-card transition-colors hover:border-accent/40",
  icon: "mb-6 inline-flex rounded-lg border border-accent/25 bg-accent/10 p-3 text-2xl text-accent",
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
        {siteContent.about.principles.map(
          ({ title, icon: Icon, description }) => (
            <li key={title} className={styles.card}>
              <span className={styles.icon}>
                <Icon aria-hidden="true" />
              </span>
              <CardHeading className="type-card-title">{title}</CardHeading>
              <p className="type-card-copy mt-3">{description}</p>
            </li>
          ),
        )}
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
