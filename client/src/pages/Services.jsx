import { siteContent } from "../config/siteContent";
import { PiFilmStripDuotone } from "react-icons/pi";
import BinaryBackground from "../components/BinaryBackground";

const styles = {
  section: "public-section mx-auto max-w-7xl",
  header: "mx-auto mb-8 max-w-2xl text-center sm:mb-10",
  heading: "type-page-title",
  description: "mt-4 type-section-copy",
  grid: "grid gap-5 sm:grid-cols-2 lg:grid-cols-3",
  card: "feature-card",
  icon: "mb-6 inline-flex rounded-lg bg-accent/10 p-3 text-2xl text-accent",
  cardHeading: "type-card-title",
  cardText: "type-card-copy mt-3",
  workflow: "mx-auto mt-10 max-w-5xl sm:mt-14",
  terminal:
    "mt-5 overflow-hidden rounded-xl border border-foreground/15 bg-terminal shadow-lg shadow-overlay/30",
  terminalBar:
    "flex items-center gap-4 border-b border-foreground/10 bg-panel px-4 py-3 font-mono text-sm text-muted",
  screen: "grid aspect-video place-items-center bg-terminal",
};

const { services } = siteContent;

// Displays Lockbox features on their standalone route.
export default function Services() {
  return (
    <div className="relative isolate flex-1 text-foreground">
      <BinaryBackground spacing={20} radius={200} />
      <div className="relative z-10">
        <ServicesContent />
      </div>
    </div>
  );
}

// Describes available capabilities and the planned transfer workflow.
export function ServicesContent({ embedded = false }) {
  const PageHeading = embedded ? "h2" : "h1";
  const SectionHeading = embedded ? "h3" : "h2";

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className={styles.section}
    >
      <header className={styles.header}>
        <PageHeading id="services-heading" className={styles.heading}>
          {services.heading}
        </PageHeading>
        <p className={styles.description}>{services.description}</p>
      </header>

      <div className={styles.grid}>
        {services.capabilities.map(({ title, icon: Icon, description }) => (
          <article key={title} className={styles.card}>
            <span className={styles.icon}>
              <Icon aria-hidden="true" />
            </span>
            <SectionHeading className={styles.cardHeading}>
              {title}
            </SectionHeading>
            <p className={styles.cardText}>{description}</p>
          </article>
        ))}
      </div>

      <section aria-labelledby="workflow-heading" className={styles.workflow}>
        <SectionHeading
          id="workflow-heading"
          className="text-xl font-semibold sm:text-2xl"
        >
          {services.workflow.heading}
        </SectionHeading>
        <figure
          aria-labelledby="transfer-video-caption"
          className={styles.terminal}
        >
          <figcaption
            id="transfer-video-caption"
            className={styles.terminalBar}
          >
            <span aria-hidden="true" className="flex shrink-0 gap-1.5">
              <span className="size-2.5 rounded-full bg-danger/80" />
              <span className="size-2.5 rounded-full bg-foreground/35" />
              <span className="size-2.5 rounded-full bg-accent/75" />
            </span>
            {services.workflow.demoHeading}
          </figcaption>
          <div className={styles.screen}>
            <PiFilmStripDuotone
              aria-hidden="true"
              className="text-5xl text-accent/35"
            />
          </div>
        </figure>
      </section>
    </section>
  );
}
