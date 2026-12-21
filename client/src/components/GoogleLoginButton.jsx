import { useState } from "react";
import { FaGoogle } from "react-icons/fa";
import { authClient } from "../../lib/auth-client";
import Button from "./Button";
import { siteContent } from "../config/siteContent";
import { useErrorNotice } from "../context/useNotice";

// Starts Google sign-in from either account form.
function GoogleLoginButton({ disabled = false, onLoadingChange } = {}) {
  const [loading, setLoading] = useState(false);
  const showError = useErrorNotice();

  // Waits for the OAuth handoff and reports failures next to the button.
  async function handleGoogleLogin() {
    if (disabled || loading) return;
    setLoading(true);
    onLoadingChange?.(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/home`,
      });
      if (result?.error) showError(siteContent.auth.googleError);
    } catch {
      showError(siteContent.auth.googleError);
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  }

  return (
    <Button
      variant="plain"
      icon={<FaGoogle />}
      onClick={handleGoogleLogin}
      disabled={disabled}
      loading={loading}
    >
      {siteContent.auth.google}
    </Button>
  );
}

export default GoogleLoginButton;
