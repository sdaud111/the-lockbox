import { useEffect, useState } from "react";
import { FiSettings } from "react-icons/fi";
import { Link, matchPath, useLocation } from "react-router-dom";

import BrandLogo from "./BrandLogo";
import Button from "./Button";
import Loader from "./Loader";
import UnderlineLink from "./UnderlineLink";
import {
  navigationItems,
  authLinks,
  siteContent,
  workspaceLinks,
} from "../config/siteContent";
import { useAuth } from "../context/useAuth";

const styles = {
  menuText: "text-sm leading-6 xl:text-base",
  header:
    "fixed inset-x-0 top-0 z-50 grid h-24 grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto] items-center gap-x-2 border-b border-foreground/10 bg-overlay/70 px-3 text-foreground backdrop-blur-md sm:gap-x-4 sm:px-6 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:grid-rows-1 xl:px-8",
  logo: "h-10 max-w-20 sm:h-12 sm:max-w-none xl:h-18",
  navigation:
    "order-3 col-span-2 mx-auto mb-2 flex h-9 min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-full border border-foreground/25 px-1 sm:gap-3 sm:px-3 xl:order-2 xl:col-span-1 xl:mb-0 xl:h-12 xl:gap-4 xl:border-2 xl:px-4",
  checking: "w-24 justify-center",
  actions:
    "order-2 flex items-center gap-1 justify-self-end sm:gap-3 xl:order-3",
  authContainer: "flex items-center gap-1 sm:gap-3",
  settingsLink:
    "grid size-10 shrink-0 place-items-center rounded-lg text-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
  plain:
    "hover:bg-brand hover:text-on-brand focus-visible:bg-brand focus-visible:text-on-brand",
};

// Displays section links and the available account actions.
export default function Navbar() {
  const { pathname } = useLocation();
  const [activeSection, setActiveSection] = useState("home");
  const { user, isPending } = useAuth();
  const [sessionResolved, setSessionResolved] = useState(
    !isPending || Boolean(user),
  );
  const checkingSession = isPending && !user && !sessionResolved;

  // Keep the known guest menu during the session refresh after login.
  if (!sessionResolved && !checkingSession) {
    setSessionResolved(true);
  }

  const privateLinks =
    user?.role === "admin"
      ? [
          ...workspaceLinks,
          { id: "admin", label: siteContent.admin.heading, href: "/admin" },
        ]
      : workspaceLinks;
  const links = user ? privateLinks : navigationItems;
  const usesSectionLinks =
    !checkingSession && !user && pathname === siteContent.homeHref;

  useEffect(() => {
    if (!usesSectionLinks) return;

    // Highlights the last landing section to reach the header.
    function updateActiveSection() {
      let currentSection = "home";

      for (const { id } of navigationItems) {
        const section = document.getElementById(id);

        if (section && section.getBoundingClientRect().top <= 98) {
          currentSection = id;
        }
      }

      setActiveSection(currentSection);
    }

    updateActiveSection();

    window.addEventListener("scroll", updateActiveSection, {
      passive: true,
    });
    window.addEventListener("resize", updateActiveSection);

    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [usesSectionLinks]);

  return (
    <header className={styles.header}>
      <BrandLogo className={styles.logo} />

      <nav
        aria-label={
          user
            ? siteContent.workspace.navigationLabel
            : siteContent.mainNavigationLabel
        }
        className={
          checkingSession
            ? `${styles.navigation} ${styles.checking}`
            : styles.navigation
        }
      >
        {checkingSession ? (
          <Loader label={siteContent.auth.checkingSession} />
        ) : (
          links.map((item) => (
            <UnderlineLink
              key={item.id}
              label={item.label}
              href={usesSectionLinks ? `#${item.id}` : item.href}
              route={!usesSectionLinks}
              active={
                usesSectionLinks
                  ? activeSection === item.id
                  : Boolean(matchPath(item.href, pathname))
              }
              variant="menu"
              textClassName={styles.menuText}
            />
          ))
        )}
      </nav>

      <div className={styles.actions}>
        {!user && !checkingSession && (
          <div className={styles.authContainer}>
            {authLinks.map((item) => (
              <Button
                key={item.href}
                to={item.href}
                variant={item.variant}
                compact
              >
                {item.label}
              </Button>
            ))}
          </div>
        )}

        <Link
          to={siteContent.settings.href}
          aria-label={siteContent.settings.heading}
          title={siteContent.settings.heading}
          aria-current={
            pathname === siteContent.settings.href ? "page" : undefined
          }
          className={`${styles.settingsLink} ${styles.plain} aria-[current=page]:bg-brand aria-[current=page]:text-on-brand`}
        >
          <FiSettings aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
