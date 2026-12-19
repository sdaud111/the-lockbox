import { FaGoogle } from "react-icons/fa";
import { authClient } from "../../lib/auth-client";
import Button from "./Button";
import { siteContent } from "../config/siteContent";

// Starts Google sign-in from either account form.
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
    <Button variant="plain" icon={<FaGoogle />} onClick={handleGoogleLogin}>
      {siteContent.auth.google}
    </Button>
  );
}

export default GoogleLoginButton;
