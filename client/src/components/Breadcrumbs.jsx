import { PiCaretRightBold } from "react-icons/pi";
import { Link, matchPath } from "react-router-dom";
import {
  breadcrumbPages,
  navigationItems,
  siteContent,
} from "../config/siteContent";

const styles = {
  trail: "mx-auto w-[90%] pt-4",
  landing: "absolute inset-x-0 top-0 z-20",
  list: "flex flex-wrap items-center gap-2 text-sm text-muted",
  link: "rounded-sm hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
  current: "flex items-center gap-2 font-semibold text-foreground",
  separator: "size-3 text-subtle",
};

// Shows the homepage link and the current route's display name.
export default function Breadcrumbs({ pathname }) {
  const home = navigationItems[0];
  const isHome = pathname === home.href;
  const page = breadcrumbPages.find(({ href }) => matchPath(href, pathname));

  return (
    <nav
      aria-label={siteContent.breadcrumbLabel}
      className={isHome ? `${styles.trail} ${styles.landing}` : styles.trail}
    >
      <ol className={styles.list}>
        {!isHome && (
          <li>
            <Link to={home.href} className={styles.link}>
              {home.label}
            </Link>
          </li>
        )}
        {page?.parent && (
          <li className="flex items-center gap-2">
            <PiCaretRightBold aria-hidden="true" className={styles.separator} />
            <Link to={page.parent.href} className={styles.link}>
              {page.parent.label}
            </Link>
          </li>
        )}
        <li aria-current="page" className={styles.current}>
          {!isHome && (
            <PiCaretRightBold aria-hidden="true" className={styles.separator} />
          )}
          {page?.label ?? siteContent.notFound.heading}
        </li>
      </ol>
    </nav>
  );
}
