import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

const styles = {
  page: "flex flex-1 items-center justify-center px-6 py-16",
  container:
    "flex flex-col gap-6 shadow-sm p-12 rounded-4xl justify-center items-center bg-[#1c1c1e] text-white",
  header: "flex flex-col gap-2 items-center",
  title: "text-2xl font-bold",
  subtitle: "text-slate-300",
  form: "flex flex-col gap-12",
  fields: "flex flex-col gap-4",
  field: "flex flex-col",
  label: "text-[1.2rem]",
  input: "w-80 border-slate-300 border-2 h-8 rounded-md p-2",
  submit:
    "bg-[rgb(13,93,86)] text-white rounded-md py-2 cursor-pointer hover:bg-[rgba(13,93,86,0.9)]",
};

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

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    setLoading(true);

    try {
      const { error } = await authClient.signIn.email({
        email, // user email address
        password, // user password -> min 8 characters by default
        rememberMe: true,
      });
      if (error) {
        setError(error.message || "Login failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Login</h1>
          <p className={styles.subtitle}>Enter your details to login</p>
        </div>

        <form className={styles.form} onSubmit={(e) => handleSubmit(e)}>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="email" className={styles.label}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                className={styles.input}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                className={styles.input}
                minLength={8}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          {error && <p className="text-red-500 font-medium">{error}</p>}

          <button type="submit" className={styles.submit}>
            {loading ? (
              <span className="inline-block size-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              "Login"
            )}
          </button>
        </form>

        <GoogleLoginButton />
      </div>
    </div>
  );
}
