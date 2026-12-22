import { useMemo } from "react";
import { Route, Routes } from "react-router-dom";
import MainLayout from "./layouts/MainLayout";
import Notices from "./components/Notices";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminRoute from "./routes/AdminRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import Activity from "./pages/Activity";
import AllFiles from "./pages/AllFiles";
import ManageAccess from "./pages/ManageAccess";
import PreviewFile from "./pages/PreviewFile";
import SharedLink from "./pages/SharedLink";
import Admin from "./pages/Admin";
import Services from "./pages/Services";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Faqs from "./pages/Faqs";
import Settings from "./pages/Settings";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import NotFound from "./pages/NotFound";
import { siteContent } from "./config/siteContent";
import { ApiReadsContext, createApiReads } from "./context/apiReads";
import { useAuth } from "./context/useAuth";

// Connects public pages and protected workspaces to the shared layout.
export default function App() {
  const { user, sessionId } = useAuth();
  const readScope = user
    ? JSON.stringify([sessionId, user.id ?? user.email, user.role])
    : null;
  const reads = useMemo(
    () => (readScope ? createApiReads() : null),
    [readScope],
  );

  return (
    <ApiReadsContext.Provider value={reads}>
      <Notices>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Landing />} />
            <Route path="login" element={<Login />} />
            <Route path="signup" element={<Signup />} />
            <Route path="services" element={<Services />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="faqs" element={<Faqs />} />
            <Route path="settings" element={<Settings />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="share/:token" element={<SharedLink />} />
            <Route path="s/:token" element={<SharedLink />} />
            <Route
              path={siteContent.files.sharedPreviewHref}
              element={<PreviewFile publicAccess />}
            />
            <Route
              path="s/:token/preview"
              element={<PreviewFile publicAccess />}
            />

            <Route element={<ProtectedRoute />}>
              <Route path="home" element={<Home />} />
              <Route path={siteContent.files.href} element={<AllFiles />} />
              <Route
                path={siteContent.files.previewHref}
                element={<PreviewFile />}
              />
              <Route
                path={siteContent.files.accessHref}
                element={<ManageAccess />}
              />
              <Route path={siteContent.profile.href} element={<Profile />} />
              <Route path="activity" element={<Activity />} />
            </Route>

            <Route element={<AdminRoute />}>
              <Route path="admin" element={<Admin />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Notices>
    </ApiReadsContext.Provider>
  );
}
