import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { authClient } from "../lib/auth-client";
import api from "../lib/axios";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";

vi.mock("../lib/env", () => ({ API_URL: null }));
vi.mock("./components/BinaryBackground", () => ({ default: () => null }));
vi.mock("./components/DocumentViewer", () => ({ default: () => null }));

// Renders the real session provider and route tree without a configured backend.
function openPage(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe("deployment without VITE_API_URL", () => {
  it("keeps the landing page usable without creating either client", async () => {
    const visitor = userEvent.setup();
    openPage("/");
    expect(authClient).toBeNull();
    expect(api).toBeNull();
    await visitor.click(screen.getByRole("link", { name: "Open workspace" }));
    expect(
      screen.getByRole("heading", { name: "Temporarily unavailable" }),
    ).toBeTruthy();
    await visitor.click(
      screen.getByRole("link", { name: "Back to landing page" }),
    );
    expect(screen.getByRole("link", { name: "Explore features" })).toBeTruthy();
  });

  it.each([
    "/login",
    "/signup",
    "/home",
    "/files",
    "/admin",
    "/share/token",
    "/s/token",
    "/share/token/preview",
    "/s/token/preview",
  ])("shows a temporary notice on %s", (path) => {
    openPage(path);
    expect(
      screen.getByRole("heading", { name: "Temporarily unavailable" }),
    ).toBeTruthy();
  });
});
