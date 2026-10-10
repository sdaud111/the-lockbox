import { useNavigate } from "react-router-dom";
import { authClient } from "../../lib/auth-client";

function SignoutButton() {
  const navigate = useNavigate();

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
    <button
      onClick={handleClick}
      className="px-4 py-2 rounded-md cursor-pointer border-white border"
    >
      Sign out
    </button>
  );
}

export default SignoutButton;
