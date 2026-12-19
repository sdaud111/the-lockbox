import { siteContent } from "../config/siteContent";
const styles = {
  page: "mx-auto w-full max-w-4xl flex-1 px-8 py-16",
  heading: "mb-6 text-3xl font-bold",
  text: "text-base leading-7 text-muted",
};

// Displays the terms page.
export default function Terms() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>{siteContent.terms.heading}</h1>
      <p className={styles.text}>{siteContent.terms.description}</p>
    </div>
  );
}
