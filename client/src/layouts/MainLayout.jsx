import { useEffect, useLayoutEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import BinaryBackground from "../components/BinaryBackground";
import Breadcrumbs from "../components/Breadcrumbs";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import RouteErrorBoundary from "../components/RouteErrorBoundary";
import { siteContent } from "../config/siteContent";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";

const styles = {
  layout: "min-h-screen text-foreground",
  content: "site-backdrop relative isolate min-h-screen pt-24",
  page: "relative z-10 flex min-h-[calc(100vh-6rem)] flex-col",
};

// Wraps the route content in the shared site background and navigation.
export default function MainLayout() {
  const { pathname, hash } = useLocation();
  const { sessionError } = useAuth();
  const showError = useErrorNotice();

  useEffect(() => {
    if (sessionError) showError(siteContent.auth.sessionError);
  }, [sessionError, showError]);

  useLayoutEffect(() => {
    if (!hash && window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname, hash]);

  return (
    <div className={styles.layout}>
      <Navbar />

      <main className={styles.content}>
        <BinaryBackground spacing={20} radius={200} />
        <div className={styles.page}>
          <Breadcrumbs pathname={pathname} />
          <RouteErrorBoundary key={pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </div>
      </main>

      <Footer />
    </div>
  );
}
