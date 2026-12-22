import { Link } from "react-router-dom";
import { FiLoader } from "react-icons/fi";

const styles = {
  base: "inline-flex cursor-pointer items-center justify-center gap-2.5 transition-colors duration-500 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
  regular: "type-button px-8 py-4",
  compact:
    "min-w-17 px-2.5 py-2 text-sm font-semibold whitespace-nowrap sm:min-w-24 sm:px-5 sm:text-base xl:min-w-28 xl:py-3",
  solid:
    "border border-brand bg-brand text-on-brand hover:bg-transparent hover:text-foreground focus-visible:bg-transparent focus-visible:text-foreground",
  plain:
    "border border-brand bg-transparent text-foreground hover:bg-brand hover:text-on-brand focus-visible:bg-brand focus-visible:text-on-brand",
  quiet:
    "border border-foreground/15 bg-field text-foreground hover:border-accent/35 hover:bg-accent/10 hover:text-accent focus-visible:text-accent",
};

// Renders an action button or a link with the same styling.
export default function Button({
  children,
  variant = "solid",
  icon,
  href,
  to,
  newTab = false,
  onClick,
  type = "button",
  pill = false,
  compact = false,
  disabled = false,
  loading = false,
  pressed,
}) {
  const Element = to ? Link : href ? "a" : "button";
  const shape = pill ? "rounded-full" : compact ? "rounded-md" : "rounded-lg";

  return (
    <Element
      {...(to
        ? {
            to,
            ...(newTab && { target: "_blank", rel: "noopener noreferrer" }),
          }
        : href
          ? { href }
          : {
              type,
              disabled: disabled || loading,
              "aria-busy": loading || undefined,
              "aria-pressed": pressed,
            })}
      onClick={onClick}
      className={`${styles.base} ${compact ? styles.compact : styles.regular} ${shape} ${
        styles[variant] ?? styles.solid
      }`}
    >
      {(icon || loading) && (
        <span
          aria-hidden="true"
          className="inline-flex text-xl [&>svg]:size-[1em]"
        >
          {loading ? <FiLoader className="motion-safe:animate-spin" /> : icon}
        </span>
      )}
      {children}
    </Element>
  );
}
