import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";
import Notices from "../components/Notices";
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

// Mirrors the public login and protected Profile and All Files routes.
function tree(initialEntries) {
  return (
    <MemoryRouter initialEntries={initialEntries}>
      <Notices>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<p>Private profile</p>} />
            <Route path="/files" element={<p>Private files</p>} />
          </Route>
        </Routes>
      </Notices>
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

  it("opens Profile once the session loads after a successful sign-in", async () => {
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

    expect(screen.getByText("Private profile")).toBeTruthy();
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

  it("passes the protected return path to Google sign-in", async () => {
    authClient.signIn.social.mockResolvedValueOnce({ data: {} });
    const user = userEvent.setup();
    render(tree(["/files"]));
    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    expect(authClient.signIn.social).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: `${window.location.origin}/files`,
    });
  });

  it("ignores redirect targets that are not in-app paths", () => {
    useAuth.mockReturnValue(signedIn);

    render(
      tree([{ pathname: "/login", state: { from: "//evil.example.com" } }]),
    );

    expect(screen.getByText("Private profile")).toBeTruthy();
  });

  it("redirects a user who is already signed in away from the login page", () => {
    useAuth.mockReturnValue(signedIn);

    render(tree(["/login"]));

    expect(screen.getByText("Private profile")).toBeTruthy();
  });

  it("shows the error and stays on the login page when sign-in fails", async () => {
    let finish;
    authClient.signIn.email.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    render(tree(["/login"]));

    await fillAndSubmit(user);

    const button = screen.getByRole("button", { name: "Login" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.disabled).toBe(true);
    expect(
      screen.getByRole("button", { name: "Continue with Google" }).disabled,
    ).toBe(true);
    await act(async () =>
      finish({
        data: null,
        error: {
          code: "INVALID_EMAIL_OR_PASSWORD",
          message: "Technical backend message",
        },
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /email and password didn’t match/,
    );
    expect(
      screen.getByRole("dialog", { name: "Couldn’t log in" }),
    ).toBeTruthy();
    expect(screen.queryByText("Technical backend message")).toBeNull();
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button.disabled).toBe(false);
    expect(screen.queryByText("Private profile")).toBeNull();
  });

  it("tells the user to wait when logins are rate limited", async () => {
    authClient.signIn.email.mockResolvedValueOnce({
      error: { status: 429, message: "Too many requests" },
    });
    const user = userEvent.setup();
    render(tree(["/login"]));
    await fillAndSubmit(user);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Wait a few minutes/,
    );
  });
});
