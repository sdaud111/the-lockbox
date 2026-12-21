import { describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import GoogleLoginButton from "./GoogleLoginButton";
import Notices from "./Notices";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { signIn: { social: vi.fn() } },
}));

describe("GoogleLoginButton", () => {
  it("starts Google sign-in with a callback to the existing /home route", async () => {
    let fail;
    authClient.signIn.social.mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Notices>
          <GoogleLoginButton />
        </Notices>
      </MemoryRouter>,
    );

    const button = screen.getByRole("button", { name: "Continue with Google" });
    await user.click(button);
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");

    expect(authClient.signIn.social).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: `${window.location.origin}/home`,
    });
    await act(async () => fail(new Error("Network error")));
    expect(button.disabled).toBe(false);
    expect(screen.getByRole("alert").textContent).toMatch(
      /Could not start Google sign-in/,
    );
  });
});
