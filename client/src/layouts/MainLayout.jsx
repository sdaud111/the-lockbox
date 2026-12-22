import { useLayoutEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { FiRefreshCw } from "react-icons/fi";
import BinaryBackground from "../components/BinaryBackground";
import Breadcrumbs from "../components/Breadcrumbs";
import Button from "../components/Button";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import RouteErrorBoundary from "../components/RouteErrorBoundary";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useAuth } from "../context/useAuth";

const styles = {
  layout: "min-h-screen text-foreground",
  content: "site-backdrop relative isolate min-h-screen pt-16 xl:pt-24",
  page: "relative z-10 flex min-h-[calc(100vh-4rem)] flex-col xl:min-h-[calc(100vh-6rem)]",
};

// Wraps the route content in the shared site background and navigation.
export default function MainLayout() {
  const { pathname, hash } = useLocation();
  const { user, sessionError, refreshSession } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const invalidate = useInvalidateApiReads();

  // Lets the visitor retry an exhausted startup session check without leaving the page.
  async function retrySession() {
    if (!refreshSession || retrying) return;
    setRetrying(true);
    try {
      await refreshSession();
    } catch {
      // The session error remains visible so the retry stays available.
    } finally {
      setRetrying(false);
    }
  }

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
          {!user && (sessionError || retrying) && (
            <div className="mx-auto mt-4 flex w-[90%] flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/20 bg-panel px-4 py-3 sm:px-5">
              <p role="status" className="text-sm text-muted">
                {retrying
                  ? siteContent.auth.checkingSession
                  : siteContent.auth.sessionError}
              </p>
              <Button
                compact
                variant="quiet"
                icon={<FiRefreshCw />}
                loading={retrying}
                onClick={retrySession}
              >
                {siteContent.files.retry}
              </Button>
            </div>
          )}
          <RouteErrorBoundary key={pathname} onRetry={invalidate}>
            <Outlet />
          </RouteErrorBoundary>
        </div>
      </main>

      <Footer />
    </div>
  );
}
