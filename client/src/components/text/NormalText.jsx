const styles = {
  text: "type-hero-copy text-center",
};

// Displays supporting copy below the landing headline.
export default function NormalText({ children }) {
  return <p className={styles.text}>{children}</p>;
}
