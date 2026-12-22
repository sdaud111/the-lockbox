import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import Auth, { AuthField } from "../components/Auth";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";
import { siteContent } from "../config/siteContent";
import { authFailureMessage } from "../utils/authMessages";

const { login } = siteContent.auth;

// Uses Profile as the default and validates any return path against this origin.
function getRedirectPath(from) {
  if (
    typeof from === "string" &&
    from.startsWith("/") &&
    !from.startsWith("//")
  ) {
    try {
      const origin = window.location.origin;
      const target = new URL(from, origin);
      if (target.origin === origin) {
        return `${target.pathname}${target.search}${target.hash}`;
      }
    } catch {
      // Use the Profile fallback for a malformed return path.
    }
  }
  return siteContent.profile.href;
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
          authFailureMessage(error, "login"),
          undefined,
          login.errorHeading,
        );
      }
    } catch {
      showError(
        siteContent.auth.connectionError,
        undefined,
        login.errorHeading,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Auth
      title={login.heading}
      description={login.description}
      redirectTo={from}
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
