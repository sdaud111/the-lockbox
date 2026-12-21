import { FaMapMarkerAlt, FaPhoneAlt, FaEnvelope } from "react-icons/fa";

import BrandLogo from "./BrandLogo";
import UnderlineLink from "./UnderlineLink";
import { useAuth } from "../context/useAuth";

import {
  authLinks,
  siteContent,
  getFooterGroups,
  legalLinks,
  socialPlatforms,
  workspaceLinks,
} from "../config/siteContent";

const styles = {
  text: "text-base leading-7",
  heading: "mb-6 text-lg font-semibold",
  contactIcon: "mt-1 shrink-0 text-base",
  socialIcon: "text-lg",
  footer: "border-t border-foreground/10 bg-chrome text-foreground",
  container: "mx-auto max-w-[88rem] px-6 lg:px-12",
  grid: "grid grid-cols-1 gap-12 py-16 sm:grid-cols-2 lg:grid-cols-4",
  socialContainer: "mt-7 flex flex-wrap gap-3",
  socialButton:
    "flex h-11 w-11 items-center justify-center rounded-full border border-foreground/25 bg-transparent text-accent transition-colors duration-500 ease-linear hover:border-brand hover:bg-brand hover:text-on-brand focus-visible:border-brand focus-visible:bg-brand focus-visible:text-on-brand",
  contactList: "space-y-5",
  contactItem: "flex items-start gap-3",
  linkList: "space-y-2",
  bottom:
    "flex flex-col gap-6 border-t border-foreground/15 py-7 md:flex-row md:items-center md:justify-between",
  legalContainer: "flex flex-wrap items-center gap-6",
};

// Displays shared contact details, resources, and legal links.
export default function Footer({
  address = siteContent.contact.address,
  phone = siteContent.contact.phone,
  email = siteContent.contact.email,
  socialLinks = {},
}) {
  const { user, isPending } = useAuth();
  const footerGroups = getFooterGroups(
    user ? workspaceLinks : isPending ? [] : authLinks,
  );
  const contactItems = [
    {
      key: "address",
      icon: FaMapMarkerAlt,
      label: address,
    },
    {
      key: "phone",
      icon: FaPhoneAlt,
      label: phone,
      href: phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : undefined,
    },
    {
      key: "email",
      icon: FaEnvelope,
      label: email,
      href: email ? `mailto:${email}` : undefined,
    },
  ];

  return (
    <footer className={`${styles.footer} ${styles.text}`}>
      <div className={styles.container}>
        <div className={styles.grid}>
          <div>
            <BrandLogo />

            <div className={styles.socialContainer}>
              {socialPlatforms.map((platform) => {
                const href = socialLinks[platform.key] || platform.href;
                const Icon = platform.icon;
                const Element = href ? "a" : "button";

                return (
                  <Element
                    key={platform.key}
                    {...(href
                      ? {
                          href,
                          target: "_blank",
                          rel: "noopener noreferrer",
                        }
                      : { type: "button" })}
                    aria-label={platform.label}
                    className={styles.socialButton}
                  >
                    <Icon aria-hidden="true" className={styles.socialIcon} />
                  </Element>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className={styles.heading}>{siteContent.contact.heading}</h3>

            <ul className={styles.contactList}>
              {contactItems
                .filter((item) => item.label)
                .map(({ key, icon: Icon, label, href }) => (
                  <li key={key} className={styles.contactItem}>
                    <Icon aria-hidden="true" className={styles.contactIcon} />

                    {href ? (
                      <UnderlineLink
                        label={label}
                        href={href}
                        textClassName={styles.text}
                      />
                    ) : (
                      <span className={styles.text}>{label}</span>
                    )}
                  </li>
                ))}
            </ul>
          </div>

          {footerGroups.map((group) => (
            <nav
              key={group.heading}
              aria-label={`${siteContent.footerNavigationLabel} ${group.heading}`}
            >
              <h3 className={styles.heading}>{group.heading}</h3>

              <ul className={styles.linkList}>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <UnderlineLink
                      {...link}
                      route
                      textClassName={styles.text}
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.bottom}>
          <p className={styles.text}>
            © {new Date().getFullYear()} {siteContent.name}.{" "}
            {siteContent.copyright}
          </p>

          <div className={styles.legalContainer}>
            {legalLinks.map(({ label, href }) => (
              <UnderlineLink
                key={href}
                label={label}
                href={href}
                route
                textClassName={styles.text}
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
