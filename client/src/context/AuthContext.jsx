import { authClient } from "../../lib/auth-client";
import { AuthContext } from "./useAuth";

export function AuthProvider({ children }) {
  const {
    data: session,
    error: sessionError,
    isPending,
    refetch: refreshSession,
  } = authClient.useSession();

  const user = session ? session.user : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        isPending,
        refreshSession,
        sessionError: Boolean(sessionError),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
