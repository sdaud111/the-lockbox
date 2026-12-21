import { beforeEach, describe, it, expect, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SignoutButton from "./SignoutButton";
import Notices from "./Notices";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { signOut: vi.fn() },
}));

// Mounts the sign-out action on the Settings route.
function renderInSettings() {
  return render(
    <MemoryRouter initialEntries={["/settings"]}>
      <Notices>
        <Routes>
          <Route path="/settings" element={<SignoutButton />} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </Notices>
    </MemoryRouter>,
  );
}

describe("SignoutButton", () => {
  beforeEach(() => {
    authClient.signOut.mockReset();
  });

  it("signs out and redirects to /login on success", async () => {
    let finish;
    authClient.signOut.mockImplementation(
      ({ fetchOptions }) =>
        new Promise((resolve) => {
          finish = () => {
            fetchOptions.onSuccess();
            resolve({ data: { success: true }, error: null });
          };
        }),
    );
    const user = userEvent.setup();
    renderInSettings();

    const signout = screen.getByRole("button", { name: "Sign out" });
    await user.click(signout);
    expect(signout.disabled).toBe(true);
    expect(signout.getAttribute("aria-busy")).toBe("true");
    expect(signout.querySelector("svg").getAttribute("class")).toContain(
      "animate-spin",
    );
    await user.click(signout);

    expect(authClient.signOut).toHaveBeenCalledOnce();
    await act(async () => finish());
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("stays on the page when sign-out does not succeed", async () => {
    authClient.signOut.mockResolvedValue({ error: { message: "failed" } });
    const user = userEvent.setup();
    renderInSettings();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Sign out" }).disabled).toBe(
      false,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/Could not sign out/);
    expect(screen.queryByText("Login page")).toBeNull();
  });
});
