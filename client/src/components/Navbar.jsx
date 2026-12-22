import { useEffect, useId, useRef, useState } from "react";
import { FiMenu, FiSettings, FiX } from "react-icons/fi";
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
    "fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between gap-3 border-b border-foreground/10 bg-overlay/70 px-4 text-foreground backdrop-blur-md sm:px-6 xl:h-24 xl:px-8",
  logo: "h-10 max-w-20 sm:h-12 sm:max-w-none xl:h-18",
  menu: "absolute inset-x-3 top-full mt-2 max-h-[calc(100dvh-5rem)] gap-3 overflow-y-auto rounded-2xl border border-foreground/15 bg-panel p-3 shadow-xl sm:right-6 sm:left-auto sm:w-80 xl:contents",
  navigation:
    "grid gap-1 [&>a]:w-full [&>a]:justify-start xl:absolute xl:top-1/2 xl:left-1/2 xl:flex xl:h-12 xl:-translate-x-1/2 xl:-translate-y-1/2 xl:items-center xl:gap-4 xl:rounded-full xl:border-2 xl:border-foreground/25 xl:px-4 xl:[&>a]:w-auto xl:[&>a]:justify-center",
  checking: "min-h-10 place-items-center xl:w-24 xl:justify-center",
  actions: "flex items-center gap-1 sm:gap-3",
  authContainer:
    "flex items-center gap-2 border-t border-foreground/10 pt-3 xl:order-first xl:gap-3 xl:border-0 xl:pt-0",
  iconControl:
    "grid size-10 shrink-0 place-items-center rounded-lg text-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
  plain:
    "hover:bg-brand hover:text-on-brand focus-visible:bg-brand focus-visible:text-on-brand",
};

// Displays section links and the available account actions.
export default function Navbar() {
  const { key, pathname } = useLocation();
  const header = useRef(null);
  const menuButton = useRef(null);
  const menuId = useId();
  const [openLocation, setOpenLocation] = useState(null);
  const menuOpen = openLocation === key;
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
    if (!menuOpen) return;

    // Dismisses the mobile menu when focus leaves via Escape or an outside click.
    function dismissMenu(event) {
      if (event.type === "keydown") {
        if (event.key !== "Escape") return;
        menuButton.current?.focus();
      } else if (header.current?.contains(event.target)) {
        return;
      }
      setOpenLocation(null);
    }

    document.addEventListener("keydown", dismissMenu);
    document.addEventListener("pointerdown", dismissMenu);
    return () => {
      document.removeEventListener("keydown", dismissMenu);
      document.removeEventListener("pointerdown", dismissMenu);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!usesSectionLinks) return;

    // Highlights the last landing section to reach the header.
    function updateActiveSection() {
      let currentSection = "home";
      const headerBottom = header.current.getBoundingClientRect().bottom + 2;

      for (const { id } of navigationItems) {
        const section = document.getElementById(id);

        if (section && section.getBoundingClientRect().top <= headerBottom) {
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
    <header ref={header} className={styles.header}>
      <BrandLogo className={styles.logo} />

      <div className={styles.actions}>
        <Link
          to={siteContent.settings.href}
          onClick={() => setOpenLocation(null)}
          aria-label={siteContent.settings.heading}
          title={siteContent.settings.heading}
          aria-current={
            pathname === siteContent.settings.href ? "page" : undefined
          }
          className={`${styles.iconControl} ${styles.plain} aria-[current=page]:bg-brand aria-[current=page]:text-on-brand`}
        >
          <FiSettings aria-hidden="true" />
        </Link>

        <button
          ref={menuButton}
          type="button"
          aria-label={menuOpen ? siteContent.closeMenu : siteContent.openMenu}
          aria-expanded={menuOpen}
          aria-controls={menuId}
          className={`${styles.iconControl} ${styles.plain} cursor-pointer xl:hidden`}
          onClick={() => setOpenLocation(menuOpen ? null : key)}
        >
          {menuOpen ? (
            <FiX aria-hidden="true" />
          ) : (
            <FiMenu aria-hidden="true" />
          )}
        </button>

        <div
          id={menuId}
          className={`${menuOpen ? "grid" : "hidden"} ${styles.menu}`}
        >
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
                      : Boolean(
                          matchPath(
                            {
                              path: item.href,
                              end: item.href !== siteContent.files.href,
                            },
                            pathname,
                          ),
                        )
                  }
                  variant="menu"
                  textClassName={styles.menuText}
                  onClick={() => setOpenLocation(null)}
                />
              ))
            )}
          </nav>

          {!user && !checkingSession && (
            <div className={styles.authContainer}>
              {authLinks.map((item) => (
                <Button
                  key={item.href}
                  to={item.href}
                  variant={item.variant}
                  compact
                  onClick={() => setOpenLocation(null)}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
