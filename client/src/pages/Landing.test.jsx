import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "../App";

vi.mock("../components/BinaryBackground", () => ({
  default: () => <canvas aria-hidden="true" />,
}));
vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: null, isPending: false }),
}));

// Mounts the route tree for a signed-out visitor.
function renderRoute(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("public page navigation", () => {
  it("links to each landing section and uses the same section spacing", () => {
    renderRoute("/");

    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });
    for (const link of within(navigation).getAllByRole("link")) {
      const href = link.getAttribute("href");
      expect(href).toMatch(/^#/);
      const section = document.getElementById(href.slice(1));
      expect(
        section?.matches(".landing-sections > section.public-section"),
      ).toBe(true);
    }

    const main = within(screen.getByRole("main"));
    expect(
      main.getByRole("link", { name: "Open workspace" }).getAttribute("href"),
    ).toBe("/home");
    expect(
      main.getByRole("link", { name: "Explore features" }).getAttribute("href"),
    ).toBe("#services");
    expect(
      main.getByRole("link", { name: "Contact us" }).getAttribute("href"),
    ).toBe("#contact");
  });

  it.each([
    ["/services", "File transfer features"],
    ["/about", "About The Lockbox"],
    ["/contact", "Contact The Lockbox"],
    ["/faqs", "Frequently Asked Questions"],
  ])("renders the standalone page at %s", (path, heading) => {
    renderRoute(path);

    expect(
      screen.getByRole("heading", { name: heading, level: 1 }),
    ).toBeTruthy();
  });

  it.each([
    ["/login", "Login", "current-password", "Login", "max-w-lg"],
    ["/signup", "Create an account", "new-password", "Sign up", "max-w-xl"],
  ])(
    "renders the shared account panel at %s",
    (path, title, autocomplete, submitLabel, widthClass) => {
      renderRoute(path);

      const main = screen.getByRole("main");
      expect(main.querySelector('canvas[aria-hidden="true"]')).toBeTruthy();

      const region = within(main).getByRole("region", { name: title });
      expect(region.classList.contains(widthClass)).toBe(true);
      const panel = within(region);
      expect(
        panel.getByLabelText("Password").getAttribute("autocomplete"),
      ).toBe(autocomplete);
      expect(
        panel.getByRole("button", { name: "Continue with Google" }),
      ).toBeTruthy();
      expect(
        panel
          .getByRole("button", { name: submitLabel })
          .classList.contains("transition-colors"),
      ).toBe(true);
    },
  );

  it("expands a question, filters results, and links to the contact page", async () => {
    const user = userEvent.setup();
    renderRoute("/faqs");

    const main = within(screen.getByRole("main"));
    const question = main.getByRole("button", { name: /how do i sign in/i });
    await user.click(question);
    expect(question.getAttribute("aria-expanded")).toBe("true");

    await user.type(main.getByRole("searchbox"), "no matching topic");
    expect(main.getByRole("status").textContent).toContain(
      "No questions match",
    );
    expect(question.isConnected).toBe(false);
    expect(
      main.getByRole("link", { name: "Contact us" }).getAttribute("href"),
    ).toBe("/contact");
  });

  it("offers Settings in the header in place of the theme toggle", () => {
    renderRoute("/");

    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });
    const header = within(navigation.closest("header"));
    const settings = header.getByRole("link", { name: "Settings" });
    expect(settings.getAttribute("href")).toBe("/settings");
    expect(settings.textContent.trim()).toBe("");
    const main = within(screen.getByRole("main"));
    for (const [name, href, ctaName] of [
      ["Login", "/login", "Open workspace"],
      ["Sign up", "/signup", "Explore features"],
    ]) {
      const link = header.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(href);
      const cta = main.getByRole("link", { name: ctaName });
      for (const motionClass of [
        "transition-colors",
        "duration-500",
        "ease-linear",
      ]) {
        expect(cta.classList.contains(motionClass)).toBe(true);
        expect(link.classList.contains(motionClass)).toBe(true);
      }
    }
    expect(
      header.queryByRole("button", { name: /switch to .* mode/i }),
    ).toBeNull();
  });

  it("shows the hero badge and a single video frame in the transfer workflow", () => {
    renderRoute("/");

    const hero = within(screen.getByRole("region", { name: "Home" }));
    expect(hero.getByText("Example verification record")).toBeTruthy();
    expect(hero.getByText("GENESIS_BLOCK:")).toBeTruthy();
    expect(hero.getByText("Verified")).toBeTruthy();

    const workflow = within(
      screen.getByRole("region", { name: "Planned transfer workflow" }),
    );
    expect(
      workflow.getByRole("figure", { name: "Transfer demo video" }),
    ).toBeTruthy();
    expect(workflow.queryByRole("list")).toBeNull();
  });

  it("changes the active palette from the Settings route", async () => {
    const user = userEvent.setup();
    localStorage.setItem("theme", "light");
    renderRoute("/settings");

    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Settings" })
        .getAttribute("aria-current"),
    ).toBe("page");

    const light = screen.getByRole("radio", { name: "Light mode" });
    const dark = screen.getByRole("radio", { name: "Dark mode" });
    expect(light.checked).toBe(true);

    await user.click(dark);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");

    await user.click(light);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("theme")).toBe("light");
  });
});
