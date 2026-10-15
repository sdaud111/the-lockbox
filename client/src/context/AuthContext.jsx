import { createContext, useContext } from "react";
import { authClient } from "../../lib/auth-client";

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const { data: session, isPending } = authClient.useSession();

  const user = session ? session.user : null;

  return (
    <AuthContext.Provider value={{ user, isPending }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
