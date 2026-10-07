import { siteContent } from "../config/siteContent";

export default function BrandLogo({
  href = siteContent.homeHref,
  className = "h-16",
}) {
  return (
    <a href={href} className="inline-block shrink-0">
      <img
        src={siteContent.logo}
        alt={`${siteContent.name} home`}
        className={`w-auto object-contain ${className}`}
      />
    </a>
  );
}