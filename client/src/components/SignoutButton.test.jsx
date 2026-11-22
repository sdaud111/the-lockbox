import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SignoutButton from "./SignoutButton";
import { authClient } from "../../lib/auth-client";

vi.mock("../../lib/auth-client", () => ({
  authClient: { signOut: vi.fn() },
}));

function renderOnHome() {
  return render(
    <MemoryRouter initialEntries={["/home"]}>
      <Routes>
        <Route path="/home" element={<SignoutButton />} />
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
    renderOnHome();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("stays on the page when sign-out does not succeed", async () => {
    authClient.signOut.mockResolvedValue({ error: { message: "failed" } });
    const user = userEvent.setup();
    renderOnHome();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();
  });
});
