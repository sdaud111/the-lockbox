import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { siteContent } from "../config/siteContent";
import IconAction from "./IconAction";

// Navigates the current page of a list.
export default function Pagination({
  page,
  totalPages,
  onChange,
  pending,
  disabled = false,
  alwaysVisible = false,
}) {
  const { activity: copy } = siteContent;
  if (!alwaysVisible && totalPages <= 1 && page === 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
      <IconAction
        label={copy.previous}
        icon={FiChevronLeft}
        disabled={disabled || page === 1}
        loading={pending === "previous"}
        onClick={() => onChange(page - 1, "previous")}
        leading
      />
      <span aria-live="polite">
        {copy.page} {page} / {Math.max(1, totalPages)}
      </span>
      <IconAction
        label={copy.next}
        icon={FiChevronRight}
        disabled={disabled || page >= totalPages}
        loading={pending === "next"}
        onClick={() => onChange(page + 1, "next")}
      />
    </div>
  );
}
