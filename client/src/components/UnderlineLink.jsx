import { FaChevronRight } from "react-icons/fa";
import { Link } from "react-router-dom";

const styles = {
  text: "text-base leading-6",
  link: "group inline-flex w-fit cursor-pointer items-center gap-3 text-foreground",
  menu: "shrink-0 justify-center rounded-xl px-2 py-1.5 xl:px-4 xl:py-2",
  footer: "py-1",
  arrow: "shrink-0",
  menuLabel: "relative whitespace-nowrap",
  footerLabel: "relative pb-2",
  underline:
    "absolute left-0 w-full rounded-full transition-colors duration-500 ease-linear group-hover:bg-brand group-focus-visible:bg-brand",
  menuUnderline: "bottom-0 h-0.5 translate-y-0.5 xl:h-1 xl:translate-y-1",
  footerUnderline: "bottom-0 h-0.5",
  active: "bg-brand",
  inactive: "bg-foreground/25",
};

// Renders a navigation or footer link with an understated active state.
export default function UnderlineLink({
  label,
  href,
  active = false,
  variant = "footer",
  showArrow = false,
  route = false,
  textClassName = styles.text,
  onClick,
}) {
  const isMenu = variant === "menu";
  const Element = route ? Link : "a";

  return (
    <Element
      {...(route ? { to: href } : { href })}
      onClick={onClick}
      aria-current={active ? (route ? "page" : "location") : undefined}
      className={`${styles.link} ${textClassName} ${
        isMenu ? styles.menu : styles.footer
      }`}
    >
      {showArrow && (
        <FaChevronRight aria-hidden="true" className={styles.arrow} />
      )}

      <span className={isMenu ? styles.menuLabel : styles.footerLabel}>
        {label}

        <span
          aria-hidden="true"
          className={`${styles.underline} ${
            isMenu ? styles.menuUnderline : styles.footerUnderline
          } ${active ? styles.active : styles.inactive}`}
        />
      </span>
    </Element>
  );
}
