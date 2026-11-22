const styles = {
  page: "flex-1 px-8 py-16",
  heading: "mb-4 text-3xl font-bold",
  text: "text-base leading-7 text-slate-300",
};

export default function About() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>About Us</h1>

      <p className={styles.text}>
        Information about The Lockbox will appear here.
      </p>
    </div>
  );
}
