import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GoogleLoginButton from "./GoogleLoginButton";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { signIn: { social: vi.fn() } },
}));

describe("GoogleLoginButton", () => {
  it("starts Google sign-in with a callback to the existing /home route", async () => {
    const user = userEvent.setup();
    render(<GoogleLoginButton />);

    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );

    expect(authClient.signIn.social).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: `${window.location.origin}/home`,
    });
  });
});
