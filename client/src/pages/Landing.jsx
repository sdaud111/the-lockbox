import { navigationItems } from "../config/siteContent";

const styles = {
  page: "text-base text-white",
  home: "min-h-[125vh] scroll-mt-24 px-8 pb-8 pt-8",
  section: "min-h-[125vh] scroll-mt-24 px-8 py-32",
  heading: "text-center text-4xl font-bold",
};

const homeSection = navigationItems[0];

const additionalSections = navigationItems.filter(
  (item) => item.id !== homeSection.id
);

export default function Landing() {
  return (
    <div className={styles.page}>
      <section
        id={homeSection.id}
        aria-label={homeSection.label}
        className={styles.home}
      >
        {/* Add your home content here. */}
      </section>

      {additionalSections.map(({ id, label }) => (
        <section
          key={id}
          id={id}
          aria-labelledby={`${id}-heading`}
          className={styles.section}
        >
          <h2 id={`${id}-heading`} className={styles.heading}>
            {label}
          </h2>

          {/* Add your section content here. */}
        </section>
      ))}
    </div>
  );
}