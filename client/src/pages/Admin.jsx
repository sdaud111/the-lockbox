import { siteContent } from "../config/siteContent";
const styles = {
  page: "flex-1 px-8 py-16",
  heading: "mb-4 text-3xl font-bold",
  text: "text-base leading-6 text-muted",
};

// Displays the admin page.
export default function Admin() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>{siteContent.admin.heading}</h1>
      <p className={styles.text}>{siteContent.admin.description}</p>
    </div>
  );
}
