import { useState } from "react";
import { FiLogOut } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { authClient } from "../../lib/auth-client";
import { siteContent } from "../config/siteContent";
import { useErrorNotice } from "../context/useNotice";
import Button from "./Button";

// Signs out and returns to the login page.
function SignoutButton() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const showError = useErrorNotice();

  // Redirects after the server accepts the sign-out request.
  async function handleClick() {
    if (loading) return;
    setLoading(true);
    try {
      const result = await authClient.signOut({
        fetchOptions: {
          onSuccess: () => navigate("/login", { replace: true }),
        },
      });
      if (result?.error) showError(siteContent.auth.signoutError);
    } catch {
      showError(siteContent.auth.signoutError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      onClick={handleClick}
      variant="plain"
      compact
      icon={<FiLogOut />}
      loading={loading}
    >
      {siteContent.auth.signout}
    </Button>
  );
}

export default SignoutButton;
