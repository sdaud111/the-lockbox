import Auth from "../components/Auth";

const styles = {
  page: "flex flex-1 items-center justify-center px-6 py-16",
};

export default function Signup() {
  return (
    <div className={styles.page}>
      <Auth type="Sign up" />
    </div>
  );
}

