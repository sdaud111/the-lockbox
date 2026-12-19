import { siteContent } from "../config/siteContent";
import { Link } from "react-router-dom";

const styles = {
  page: "flex flex-1 flex-col items-center justify-center gap-6 px-8 py-16 text-center",
  heading: "text-4xl font-bold",
  text: "text-base text-muted",
  link: "rounded-lg bg-brand px-6 py-3 text-foreground hover:bg-brand/90",
};

// Displays the missing-page message.
export default function NotFound() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>{siteContent.notFound.heading}</h1>
      <p className={styles.text}>{siteContent.notFound.description}</p>
      <Link to="/" className={styles.link}>
        {siteContent.notFound.returnLabel}
      </Link>
    </div>
  );
}
