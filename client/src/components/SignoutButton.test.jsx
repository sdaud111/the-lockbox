import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SignoutButton from "./SignoutButton";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { signOut: vi.fn() },
}));

// Mounts the sign-out action on the Settings route.
function renderInSettings() {
  return render(
    <MemoryRouter initialEntries={["/settings"]}>
      <Routes>
        <Route path="/settings" element={<SignoutButton />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SignoutButton", () => {
  it("signs out and redirects to /login on success", async () => {
    authClient.signOut.mockImplementation(async ({ fetchOptions }) => {
      fetchOptions.onSuccess();
    });
    const user = userEvent.setup();
    renderInSettings();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("stays on the page when sign-out does not succeed", async () => {
    authClient.signOut.mockResolvedValue({ error: { message: "failed" } });
    const user = userEvent.setup();
    renderInSettings();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();
  });
});
