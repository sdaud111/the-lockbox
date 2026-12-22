import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Signup from "./Signup";
import Notices from "../components/Notices";
import ProtectedRoute from "../routes/ProtectedRoute";
import { useAuth } from "../context/useAuth";
import { authClient } from "../../lib/auth-client";

vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../../lib/auth-client", () => ({
  authClient: { signUp: { email: vi.fn() }, signIn: { social: vi.fn() } },
}));

function tree() {
  return (
    <MemoryRouter initialEntries={["/signup"]}>
      <Notices>
        <Routes>
          <Route path="/signup" element={<Signup />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<p>Private profile</p>} />
          </Route>
          <Route path="*" element={<p>Not found</p>} />
        </Routes>
      </Notices>
    </MemoryRouter>
  );
}

async function fillAndSubmit(user) {
  await user.type(screen.getByLabelText("Name"), "Alice");
  await user.type(screen.getByLabelText("Email"), "alice@example.com");
  await user.type(screen.getByLabelText("Password"), "correct-horse");
  await user.click(screen.getByRole("button", { name: "Sign up" }));
}

describe("Signup", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ user: null, isPending: false });
  });

  it("opens Profile once the new session loads", async () => {
    authClient.signUp.email.mockResolvedValue({ data: {}, error: null });
    const user = userEvent.setup();
    const { rerender } = render(tree());

    await fillAndSubmit(user);

    const [body] = authClient.signUp.email.mock.calls[0];
    expect(body).toEqual({
      email: "alice@example.com",
      password: "correct-horse",
      name: "Alice",
    });

    // Sign-up auto signs in; simulate Better Auth's session refetch.
    useAuth.mockReturnValue({ user: { id: "1" }, isPending: false });
    rerender(tree());

    expect(screen.getByText("Private profile")).toBeTruthy();
    expect(screen.queryByText("Not found")).toBeNull();
  });

  it("shows the error and stays on the signup page when sign-up fails", async () => {
    let finish;
    authClient.signUp.email.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    render(tree());

    await fillAndSubmit(user);

    const button = screen.getByRole("button", { name: "Sign up" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.disabled).toBe(true);
    await act(async () =>
      finish({
        data: null,
        error: {
          code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
          status: 422,
          message: "User already exists",
        },
      }),
    );
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /try logging in with your original sign-in method/,
    );
    expect(
      screen.getByRole("dialog", { name: "Couldn’t create your account" }),
    ).toBeTruthy();
    expect(button.disabled).toBe(false);
  });

  it("opens Profile for a user who is already signed in", () => {
    useAuth.mockReturnValue({ user: { id: "1" }, isPending: false });

    render(tree());

    expect(screen.getByText("Private profile")).toBeTruthy();
  });
});
