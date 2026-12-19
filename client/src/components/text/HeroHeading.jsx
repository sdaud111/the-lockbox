const styles = {
  greenText: "text-accent",
  heading: "type-hero w-full text-center text-foreground",
};

// Highlights part of the landing headline.
export function GreenText({ children }) {
  return <span className={styles.greenText}>{children}</span>;
}

// Displays the primary landing headline.
export default function HeroHeading({ children }) {
  return <h1 className={styles.heading}>{children}</h1>;
}
