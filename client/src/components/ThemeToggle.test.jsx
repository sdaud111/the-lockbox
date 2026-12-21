import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ThemeToggle from "./ThemeToggle";

// jsdom does not implement matchMedia; stub the OS colour-scheme preference.
function mockSystemPrefersDark(prefersDark) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({ matches: prefersDark }),
  );
}

describe("ThemeToggle", () => {
  beforeEach(() => {
    mockSystemPrefersDark(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the saved theme over the system preference", () => {
    mockSystemPrefersDark(false);
    localStorage.setItem("theme", "dark");

    render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Switch to light mode" }),
    ).toBeTruthy();
  });

  it("falls back to the system preference when nothing is saved", () => {
    mockSystemPrefersDark(true);

    render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Switch to light mode" }),
    ).toBeTruthy();
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("toggles the dark class and persists the choice when clicked", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(false);

    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(screen.getAllByRole("button")).toEqual([toggle]);
    await user.click(toggle);

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");

    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBe(
      toggle,
    );
    await user.keyboard("{Enter}");

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("theme")).toBe("light");

    unmount();
    mockSystemPrefersDark(true);
    render(<ThemeToggle />);

    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(
      screen.getByRole("button", { name: "Switch to dark mode" }),
    ).toBeTruthy();
  });
});
