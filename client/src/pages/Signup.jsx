import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Auth, { AuthField } from "../components/Auth";
import { siteContent } from "../config/siteContent";

// Creates an account and redirects when the session becomes available.
export default function Signup() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { user } = useAuth();

  // Sign-up signs the user in automatically; redirect once the session loads.
  if (user) {
    return <Navigate to="/home" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    await authClient.signUp.email(
      {
        email, // user email address
        password, // user password -> min 8 characters by default
        name, // user display name
      },
      {
        onRequest: () => {
          setLoading(true);
        },
        onError: (ctx) => {
          setLoading(false);
          // display the error message
          setError(ctx.error.message);
        },
      },
    );
  };

  return (
    <Auth
      title={siteContent.auth.signup.heading}
      submitLabel={siteContent.auth.signup.submitLabel}
      onSubmit={handleSubmit}
      loading={loading}
      error={error}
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
        required
      />
    </Auth>
  );
}
