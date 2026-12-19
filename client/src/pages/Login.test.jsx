import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";
import ProtectedRoute from "../routes/ProtectedRoute";
import { useAuth } from "../context/useAuth";
import { authClient } from "../../lib/auth-client";

vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../../lib/auth-client", () => ({
  authClient: { signIn: { email: vi.fn(), social: vi.fn() } },
}));

const signedIn = { user: { id: "1", role: "user" }, isPending: false };
const signedOut = { user: null, isPending: false };

// Mirrors the real route structure: /login is public, /home and /files are
// protected.
function tree(initialEntries) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/home" element={<p>Private home</p>} />
          <Route path="/files" element={<p>Private files</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

async function fillAndSubmit(user) {
  await user.type(screen.getByLabelText("Email"), "alice@example.com");
  await user.type(screen.getByLabelText("Password"), "correct-horse");
  await user.click(screen.getByRole("button", { name: "Login" }));
}

describe("Login", () => {
  beforeEach(() => {
    useAuth.mockReturnValue(signedOut);
  });

  it("redirects to /home once the session loads after a successful sign-in", async () => {
    authClient.signIn.email.mockResolvedValue({ data: {}, error: null });
    const user = userEvent.setup();
    const { rerender } = render(tree(["/login"]));

    await fillAndSubmit(user);

    expect(authClient.signIn.email).toHaveBeenCalledWith({
      email: "alice@example.com",
      password: "correct-horse",
      rememberMe: true,
    });

    // Better Auth refetches the session after sign-in; simulate it arriving.
    useAuth.mockReturnValue(signedIn);
    rerender(tree(["/login"]));

    expect(screen.getByText("Private home")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Login" })).toBeNull();
  });

  it("returns the user to the protected page they originally requested", async () => {
    authClient.signIn.email.mockResolvedValue({ data: {}, error: null });
    const user = userEvent.setup();
    const { rerender } = render(tree(["/files"]));

    // ProtectedRoute sends the anonymous user to /login with state.from.
    expect(screen.getByRole("button", { name: "Login" })).toBeTruthy();

    await fillAndSubmit(user);
    useAuth.mockReturnValue(signedIn);
    rerender(tree(["/files"]));

    expect(screen.getByText("Private files")).toBeTruthy();
  });

  it("ignores redirect targets that are not in-app paths", () => {
    useAuth.mockReturnValue(signedIn);

    render(
      tree([{ pathname: "/login", state: { from: "//evil.example.com" } }]),
    );

    expect(screen.getByText("Private home")).toBeTruthy();
  });

  it("redirects a user who is already signed in away from the login page", () => {
    useAuth.mockReturnValue(signedIn);

    render(tree(["/login"]));

    expect(screen.getByText("Private home")).toBeTruthy();
  });

  it("shows the error and stays on the login page when sign-in fails", async () => {
    authClient.signIn.email.mockResolvedValue({
      data: null,
      error: { message: "Invalid email or password" },
    });
    const user = userEvent.setup();
    render(tree(["/login"]));

    await fillAndSubmit(user);

    expect(await screen.findByText("Invalid email or password")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Login" })).toBeTruthy();
    expect(screen.queryByText("Private home")).toBeNull();
  });
});
