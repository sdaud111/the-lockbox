import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../context/useAuth";

vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));

function LoginProbe() {
  const location = useLocation();
  return <p>Login page, from: {location.state?.from ?? "none"}</p>;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginProbe />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/home" element={<p>Private home</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("renders nothing while the session is loading", () => {
    useAuth.mockReturnValue({ user: null, isPending: true });

    const { container } = renderAt("/home");

    expect(container.innerHTML).toBe("");
  });

  it("redirects anonymous users to /login and remembers the requested page", () => {
    useAuth.mockReturnValue({ user: null, isPending: false });

    renderAt("/home");

    expect(screen.getByText("Login page, from: /home")).toBeTruthy();
    expect(screen.queryByText("Private home")).toBeNull();
  });

  it("renders the protected page for a signed-in user", () => {
    useAuth.mockReturnValue({
      user: { id: "1", role: "user" },
      isPending: false,
    });

    renderAt("/home");

    expect(screen.getByText("Private home")).toBeTruthy();
  });

  it("keeps the protected page mounted during a session check with a known user", () => {
    useAuth.mockReturnValue({
      user: { id: "1", role: "user" },
      isPending: true,
    });
    renderAt("/home");
    expect(screen.getByText("Private home")).toBeTruthy();
  });
});
