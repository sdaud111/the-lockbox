import { siteContent } from "../config/siteContent";

const styles = {
  link: "inline-block shrink-0",
  image: "w-auto object-contain [filter:var(--site-wordmark-filter)]",
  defaultSize: "h-16",
};

// Displays a wordmark that stays legible in both color schemes.
export default function BrandLogo({
  href = siteContent.homeHref,
  className = styles.defaultSize,
}) {
  return (
    <a href={href} className={styles.link}>
      <img
        src={siteContent.logo}
        alt={siteContent.homeLabel}
        className={`${styles.image} ${className}`}
      />
    </a>
  );
}
