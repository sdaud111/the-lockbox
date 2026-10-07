import {
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaEnvelope,
} from "react-icons/fa";

import BrandLogo from "./BrandLogo";
import UnderlineLink from "./UnderlineLink";

import {
  siteContent,
  footerGroups,
  legalLinks,
  socialPlatforms,
} from "../config/siteContent";

export default function Footer({
  address = siteContent.contact.address,
  phone = siteContent.contact.phone,
  email = siteContent.contact.email,
  socialLinks = {},
}) {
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
      href: phone
        ? `tel:${phone.replace(/[^\d+]/g, "")}`
        : undefined,
    },
    {
      key: "email",
      icon: FaEnvelope,
      label: email,
      href: email ? `mailto:${email}` : undefined,
    },
  ];

  return (
    <footer className="border-t border-white/10 bg-[#1c1c1e] text-sm text-white">
      <div className="mx-auto max-w-[88rem] px-6 lg:px-12">
        <div
          className="
            grid grid-cols-1 gap-12 py-16
            sm:grid-cols-2 lg:grid-cols-4
          "
        >
          <div>
            <BrandLogo />

            <div className="mt-7 flex flex-wrap gap-3">
              {socialPlatforms.map((platform) => {
                const href =
                  socialLinks[platform.key] || platform.href;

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
                    className="
                      flex h-11 w-11 items-center justify-center
                      rounded-full border border-[#ffffff40]
                      bg-transparent text-[#0d5d56]
                      transition-colors duration-500 ease-linear
                      hover:border-[#0d5d56]
                      hover:bg-[#0d5d56] hover:text-white
                      focus-visible:border-[#0d5d56]
                      focus-visible:bg-[#0d5d56]
                      focus-visible:text-white
                    "
                  >
                    <Icon aria-hidden="true" className="text-lg" />
                  </Element>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="mb-6 text-lg font-semibold">
              {siteContent.contact.heading}
            </h3>

            <ul className="space-y-5">
              {contactItems
                .filter((item) => item.label)
                .map(({ key, icon: Icon, label, href }) => (
                  <li
                    key={key}
                    className="flex items-start gap-3"
                  >
                    <Icon
                      aria-hidden="true"
                      className="mt-1 shrink-0 text-base"
                    />

                    {href ? (
                      <UnderlineLink
                        label={label}
                        href={href}
                        textClassName="text-sm"
                      />
                    ) : (
                      <span className="leading-6">{label}</span>
                    )}
                  </li>
                ))}
            </ul>
          </div>

          {footerGroups.map((group) => (
            <nav
              key={group.heading}
              aria-label={`Footer ${group.heading}`}
            >
              <h3 className="mb-6 text-lg font-semibold">
                {group.heading}
              </h3>

              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <UnderlineLink
                      {...link}
                      textClassName="text-sm"
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div
          className="
            flex flex-col gap-6 border-t border-white/15 py-7
            md:flex-row md:items-center md:justify-between
          "
        >
          <p className="text-sm leading-6">
            © {new Date().getFullYear()} {siteContent.name}.{" "}
            {siteContent.copyright}
          </p>

          <div className="flex flex-wrap items-center gap-6">
            {legalLinks.map(({ label, href }) => (
              <UnderlineLink
                key={href}
                label={label}
                href={href}
                textClassName="text-sm"
              />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}