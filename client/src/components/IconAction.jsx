import { FiLoader } from "react-icons/fi";
import { Link } from "react-router-dom";

// Displays a file action with a tooltip for both mouse and keyboard users.
export default function IconAction({
  label,
  hint = label,
  icon: Icon,
  loading,
  disabled,
  expanded,
  hasPopup,
  leading = false,
  to,
  newTab = false,
  onClick,
}) {
  const unavailable = disabled || loading;
  const navigate = to && !unavailable;
  const Element = navigate ? Link : "button";
  return (
    <span className="group relative inline-flex">
      <Element
        {...(navigate
          ? {
              to,
              ...(newTab && { target: "_blank", rel: "noopener noreferrer" }),
            }
          : { type: "button" })}
        aria-label={label}
        aria-expanded={expanded}
        aria-haspopup={hasPopup}
        aria-busy={loading || undefined}
        aria-disabled={unavailable || undefined}
        onClick={unavailable ? undefined : onClick}
        className="grid size-8 place-items-center rounded-lg border border-accent/20 bg-accent/5 text-accent transition-colors hover:border-accent/50 hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-expanded:bg-accent/15 aria-disabled:cursor-default aria-disabled:opacity-55 motion-reduce:transition-none sm:size-9"
      >
        {loading ? (
          <FiLoader
            aria-hidden="true"
            className="size-4 motion-safe:animate-spin"
          />
        ) : (
          <Icon aria-hidden="true" className="size-4" />
        )}
      </Element>
      <span
        aria-hidden="true"
        className={`pointer-events-none invisible absolute bottom-full z-10 mb-1 rounded-md border border-foreground/12 bg-panel px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-muted shadow-md group-hover:visible group-focus-within:visible ${leading ? "left-0 sm:right-0 sm:left-auto" : "right-0"}`}
      >
        {hint}
      </span>
    </span>
  );
}
