import { siteContent } from "../config/siteContent";

// Aligns row details with a compact group of actions.
export default function FileRow({
  summary,
  actionLabel = siteContent.files.actions,
  compact = false,
  children,
}) {
  return (
    <div
      className={`grid min-w-0 items-center gap-3 ${compact ? "grid-cols-[minmax(0,1fr)_auto]" : "sm:grid-cols-[minmax(0,1fr)_auto]"}`}
    >
      {summary}
      {children && (
        <div
          role="group"
          aria-label={actionLabel}
          className="flex flex-wrap items-center gap-1.5"
        >
          {children}
        </div>
      )}
    </div>
  );
}
