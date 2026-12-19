const styles = {
  container:
    "flex w-fit items-center gap-2.5 self-center rounded-full bg-chrome/80 px-6 py-2 text-accent shadow-sm sm:px-8",
  text: "text-sm leading-tight font-normal tracking-[0.13em] uppercase",
  bullet: "size-2 shrink-0 rounded-full bg-current",
};

// Displays the short label above the landing headline.
export default function Tagline({ children }) {
  return (
    <div className={styles.container}>
      <span className={styles.bullet} aria-hidden="true" />
      <span className={styles.text}>{children}</span>
    </div>
  );
}
