import { siteContent } from "../config/siteContent";

const styles = {
  page: "flex-1 px-8 py-16",
  heading: "mb-6 text-3xl font-bold",
  details: "space-y-4 text-base leading-7 text-slate-300",
  link: "hover:text-white",
};

export default function Contact() {
  const { address, phone, email } = siteContent.contact;

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Contact Us</h1>

      <div className={styles.details}>
        <p>{address}</p>

        <p>
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            className={styles.link}
          >
            {phone}
          </a>
        </p>

        <p>
          <a href={`mailto:${email}`} className={styles.link}>
            {email}
          </a>
        </p>
      </div>
    </div>
  );
}
