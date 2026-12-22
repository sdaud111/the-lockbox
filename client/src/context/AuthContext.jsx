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
        sessionId: session?.session?.id,
        isPending,
        refreshSession,
        sessionError: Boolean(sessionError && sessionError.status !== 401),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
