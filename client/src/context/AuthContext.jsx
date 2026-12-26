import { authClient } from "../../lib/auth-client";
import { AuthContext } from "./useAuth";

// Skips session requests when the deployment has no backend.
export function AuthProvider({ children }) {
  if (authClient) return <SessionProvider>{children}</SessionProvider>;

  return (
    <AuthContext.Provider value={{ user: null, isPending: false }}>
      {children}
    </AuthContext.Provider>
  );
}

// Shares the configured Better Auth session with the application.
function SessionProvider({ children }) {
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
