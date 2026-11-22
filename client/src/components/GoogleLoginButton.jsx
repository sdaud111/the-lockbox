import { FaGoogle } from "react-icons/fa";
import { authClient } from "../../lib/auth-client";

function GoogleLoginButton() {
  const handleGoogleLogin = async () => {
    await authClient.signIn.social({
      provider: "google",
      // Absolute URL on this app's own origin; the backend only accepts it
      // because CLIENT_URL lists the same origin as trusted.
      callbackURL: `${window.location.origin}/home`,
    });
  };

  return (
    <button
      onClick={handleGoogleLogin}
      className="flex gap-2 items-center justify-center border-2 border-slate-300 py-2 rounded-md self-stretch"
    >
      <FaGoogle className="w-8" size="18" />
      Continue with Google
    </button>
  );
}

export default GoogleLoginButton;
