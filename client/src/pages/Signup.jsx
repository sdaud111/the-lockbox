import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";
import Auth, { AuthField } from "../components/Auth";
import { siteContent } from "../config/siteContent";
import { authFailureMessage } from "../utils/authMessages";

const { signup } = siteContent.auth;

// Creates an account and redirects when the session becomes available.
export default function Signup() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const showError = useErrorNotice();

  const { user } = useAuth();

  // Sign-up signs the user in automatically; redirect once the session loads.
  if (user) {
    return <Navigate to={siteContent.profile.href} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const { error } = await authClient.signUp.email({
        email,
        password,
        name,
      });
      if (error)
        showError(
          authFailureMessage(error, "signup"),
          undefined,
          signup.errorHeading,
        );
    } catch {
      showError(
        siteContent.auth.connectionError,
        undefined,
        signup.errorHeading,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Auth
      title={signup.heading}
      description={signup.description}
      submitLabel={signup.submitLabel}
      onSubmit={handleSubmit}
      loading={loading}
      wide
    >
      <AuthField
        id="name"
        label={siteContent.auth.fields.name}
        type="text"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        minLength={3}
        required
      />
      <AuthField
        id="email"
        label={siteContent.auth.fields.email}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <AuthField
        id="password"
        label={siteContent.auth.fields.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        minLength={8}
        maxLength={128}
        hint={siteContent.auth.passwordLength}
        required
      />
    </Auth>
  );
}
