import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AdminRoute from "./AdminRoute";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({ useAuth: vi.fn() }));

function LoginProbe() {
  const location = useLocation();
  return <p>Login page, from: {location.state?.from ?? "none"}</p>;
}

function renderAdmin() {
  return render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route path="/login" element={<LoginProbe />} />
        <Route path="/home" element={<p>User home</p>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<p>Admin panel</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("AdminRoute", () => {
  it("renders nothing while the session is loading", () => {
    useAuth.mockReturnValue({ user: null, isPending: true });

    const { container } = renderAdmin();

    expect(container.innerHTML).toBe("");
  });

  it("redirects anonymous users to /login", () => {
    useAuth.mockReturnValue({ user: null, isPending: false });

    renderAdmin();

    expect(screen.getByText("Login page, from: /admin")).toBeTruthy();
    expect(screen.queryByText("Admin panel")).toBeNull();
  });

  it("redirects signed-in non-admin users to /home", () => {
    useAuth.mockReturnValue({
      user: { id: "1", role: "user" },
      isPending: false,
    });

    renderAdmin();

    expect(screen.getByText("User home")).toBeTruthy();
    expect(screen.queryByText("Admin panel")).toBeNull();
  });

  it("redirects users without a role to /home", () => {
    useAuth.mockReturnValue({
      user: { id: "1", role: null },
      isPending: false,
    });

    renderAdmin();

    expect(screen.getByText("User home")).toBeTruthy();
  });

  it("renders the admin page for admins", () => {
    useAuth.mockReturnValue({
      user: { id: "2", role: "admin" },
      isPending: false,
    });

    renderAdmin();

    expect(screen.getByText("Admin panel")).toBeTruthy();
  });
});
