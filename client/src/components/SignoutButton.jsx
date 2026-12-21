import { useNavigate } from "react-router-dom";
import { authClient } from "../../lib/auth-client";
import { siteContent } from "../config/siteContent";
import Button from "./Button";

// Signs out and returns to the login page.
function SignoutButton() {
  const navigate = useNavigate();

  // Redirects after the server accepts the sign-out request.
  async function handleClick() {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          navigate("/login", { replace: true }); // redirect to login page
        },
      },
    });
  }

  return (
    <Button onClick={handleClick} variant="plain" compact>
      {siteContent.auth.signout}
    </Button>
  );
}

export default SignoutButton;
