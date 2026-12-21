import { useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const styles = {
  layout: "min-h-screen text-foreground",
  content: "site-backdrop min-h-screen pt-24",
  page: "flex min-h-[calc(100vh-6rem)] flex-col",
};

// Wraps the route content in the shared site background and navigation.
export default function MainLayout() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if (!hash && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname, hash]);

  return (
    <div className={styles.layout}>
      <Navbar />

      <main className={styles.content}>
        <div className={styles.page}>
          <Outlet />
        </div>
      </main>

      <Footer />
    </div>
  );
}
