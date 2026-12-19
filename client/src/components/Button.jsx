const styles = {
  base: "inline-flex cursor-pointer items-center justify-center gap-2.5 transition-colors duration-500 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none",
  regular: "type-button px-8 py-4",
  compact:
    "min-w-17 px-2.5 py-2 text-sm font-semibold whitespace-nowrap sm:min-w-24 sm:px-5 sm:text-base xl:min-w-28 xl:py-3",
  solid:
    "border border-brand bg-brand text-on-brand hover:bg-transparent hover:text-foreground focus-visible:bg-transparent focus-visible:text-foreground",
  plain:
    "border border-brand bg-transparent text-foreground hover:bg-brand hover:text-on-brand focus-visible:bg-brand focus-visible:text-on-brand",
};

// Renders an action button or a link with the same styling.
export default function Button({
  children,
  variant = "solid",
  icon,
  href,
  onClick,
  type = "button",
  pill = false,
  compact = false,
}) {
  const Element = href ? "a" : "button";

  return (
    <Element
      {...(href ? { href } : { type })}
      onClick={onClick}
      className={`${styles.base} ${compact ? styles.compact : styles.regular} ${pill ? "rounded-full" : "rounded-lg"} ${
        variant === "plain" ? styles.plain : styles.solid
      }`}
    >
      {icon && (
        <span
          aria-hidden="true"
          className="inline-flex text-xl [&>svg]:size-[1em]"
        >
          {icon}
        </span>
      )}
      {children}
    </Element>
  );
}
