import { authClient } from "../../lib/auth-client";
import { AuthContext } from "./useAuth";

export function AuthProvider({ children }) {
  const { data: session, isPending } = authClient.useSession();

  const user = session ? session.user : null;

  return (
    <AuthContext.Provider value={{ user, isPending }}>
      {children}
    </AuthContext.Provider>
  );
}
