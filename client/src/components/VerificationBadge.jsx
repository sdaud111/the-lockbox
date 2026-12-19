const styles = {
  container:
    "mt-3 grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-lg border border-foreground/10 bg-terminal px-4 py-4 text-left font-mono text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5 lg:text-base",
  label: "flex items-center gap-2 text-accent",
  value:
    "order-last col-span-2 break-all text-subtle sm:order-none sm:col-span-1 sm:text-center",
  status:
    "justify-self-end rounded bg-accent/15 px-2 py-1 font-semibold uppercase text-accent",
};

// Displays the illustrative verification record from the landing page.
export default function VerificationBadge({ caption, label, value, status }) {
  return (
    <figure className={styles.container} title={caption}>
      <figcaption className="sr-only">{caption}</figcaption>
      <span className={styles.label}>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="14" rx="1" />
          <path d="m7 9 3 3-3 3M13 15h4" />
        </svg>
        {label}
      </span>

      <span className={styles.value}>{value}</span>

      <span className={styles.status}>{status}</span>
    </figure>
  );
}
