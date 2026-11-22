import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthProvider } from "./AuthContext";
import { useAuth } from "./useAuth";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { useSession: vi.fn() },
}));

function AuthProbe() {
  const { user, isPending } = useAuth();
  return (
    <p>
      {isPending ? "pending" : "ready"}: {user ? user.email : "no user"}
    </p>
  );
}

describe("AuthContext", () => {
  it("exposes the signed-in user from the Better Auth session", () => {
    authClient.useSession.mockReturnValue({
      data: { user: { email: "user@example.com" }, session: { id: "s1" } },
      isPending: false,
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByText("ready: user@example.com")).toBeTruthy();
  });

  it("exposes a null user and the pending flag while loading", () => {
    authClient.useSession.mockReturnValue({ data: null, isPending: true });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByText("pending: no user")).toBeTruthy();
  });

  it("throws when useAuth is used outside AuthProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<AuthProbe />)).toThrow(
      "useAuth must be used inside AuthProvider",
    );
  });
});
