import BrandLogo from "./BrandLogo";
import UnderlineLink from "./UnderlineLink";
import {
  navigationItems,
  authLinks,
} from "../config/siteContent";

export default function Navbar({
  showSections = true,
  activeSection = "home",
}) {
  return (
    <header
      className="
        fixed inset-x-0 top-0 z-50
        flex h-24 items-center justify-between
        border-b border-white/10 bg-black/70
        px-8 text-lg text-white backdrop-blur-md
      "
    >
      <BrandLogo
        href={showSections ? "#home" : "/"}
        className="h-18"
      />

      {showSections && (
        <nav
          aria-label="Landing page sections"
          className="
            flex gap-8 rounded-full
            border-2 border-[#ffffff40] px-4 py-2
          "
        >
          {navigationItems.map((item) => (
            <UnderlineLink
              key={item.id}
              label={item.label}
              href={`#${item.id}`}
              active={activeSection === item.id}
              variant="menu"
            />
          ))}
        </nav>
      )}

      <div className="flex items-center gap-4">
        {authLinks.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={`
              rounded-lg py-4 text-white
              transition-colors duration-500 ease-linear
              ${
                item.variant === "solid"
                  ? `
                    border border-[#0d5d56]
                    bg-[#0d5d56] px-12
                    hover:bg-transparent
                    focus-visible:bg-transparent
                  `
                  : `
                    bg-transparent px-8
                    hover:bg-[#0d5d56]
                    focus-visible:bg-[#0d5d56]
                  `
              }
            `}
          >
            {item.label}
          </a>
        ))}
      </div>
    </header>
  );
}