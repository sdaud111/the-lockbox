import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import Auth, { AuthField } from "../components/Auth";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";
import { siteContent } from "../config/siteContent";

const DEFAULT_REDIRECT = "/home";

// Only allow in-app absolute paths ("/home"), never "//host" or full URLs.
function getRedirectPath(from) {
  if (
    typeof from === "string" &&
    from.startsWith("/") &&
    !from.startsWith("//")
  ) {
    return from;
  }
  return DEFAULT_REDIRECT;
}

// Signs in with email and redirects when the session becomes available.
export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const showError = useErrorNotice();

  const { user } = useAuth();
  const location = useLocation();
  const from = getRedirectPath(location.state?.from);

  // Redirect once the session is loaded. Better Auth refetches the session
  // after a successful sign-in, so this also covers the post-login redirect
  // without racing ProtectedRoute.
  if (user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const { error } = await authClient.signIn.email({
        email, // user email address
        password, // user password -> min 8 characters by default
        rememberMe: true,
      });
      if (error) {
        showError(
          error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401
            ? siteContent.auth.login.credentials
            : siteContent.auth.login.error,
        );
      }
    } catch {
      showError(siteContent.auth.login.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Auth
      title={siteContent.auth.login.heading}
      onSubmit={handleSubmit}
      loading={loading}
    >
      <AuthField
        id="email"
        label={siteContent.auth.fields.email}
        type="email"
        autoComplete="email"
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <AuthField
        id="password"
        label={siteContent.auth.fields.password}
        type="password"
        autoComplete="current-password"
        minLength={8}
        onChange={(event) => setPassword(event.target.value)}
        required
      />
    </Auth>
  );
}
