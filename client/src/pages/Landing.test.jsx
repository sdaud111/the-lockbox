import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { getContactDraftUrl } from "../config/siteContent";

vi.mock("../components/BinaryBackground", () => ({
  default: () => <canvas aria-hidden="true" />,
}));
vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: null, isPending: false }),
}));

// Mounts the route tree for a signed-out visitor.
function renderRoute(path) {
  return render(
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
    ).toBe("/login");
    expect(
      main.getByRole("link", { name: "Explore features" }).getAttribute("href"),
    ).toBe("#services");
    expect(
      main.getByRole("link", { name: "Contact us" }).getAttribute("href"),
    ).toBe("#contact");
  });

  it.each([
    ["/", "Home"],
    ["/login", "Login"],
    ["/signup", "Sign up"],
    ["/services", "Services"],
    ["/about", "About"],
    ["/contact", "Contact Us"],
    ["/faqs", "FAQs"],
    ["/settings", "Settings"],
    ["/privacy", "Privacy Policy"],
    ["/terms", "Terms & Conditions"],
    ["/missing-page", "Page not found"],
  ])("shows the route breadcrumb at %s", (path, label) => {
    renderRoute(path);

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb.querySelector('[aria-current="page"]').textContent).toBe(
      label,
    );
    const home = within(breadcrumb).queryByRole("link", { name: "Home" });
    if (path === "/") {
      expect(home).toBeNull();
    } else {
      expect(home.getAttribute("href")).toBe("/");
    }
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

  it.each(["/", "/about"])("credits both developers on %s", (path) => {
    renderRoute(path);
    const about = within(
      screen.getByRole("region", { name: "About The Lockbox" }),
    );
    const daud = about.getByRole("heading", { name: "Daud Shafi Khan" });
    const hassan = about.getByRole("heading", { name: "Hassan Shahid" });
    expect(
      within(daud.parentElement).getByText("Frontend Developer"),
    ).toBeTruthy();
    expect(
      within(hassan.parentElement).getByText("Backend Developer"),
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

  it.each(["/", "/contact"])("shows the support mailbox on %s", (path) => {
    renderRoute(path);
    const contact = within(
      screen.getByRole("region", { name: "Contact The Lockbox" }),
    );
    expect(contact.getByText("thelockbox@gmail.com")).toBeTruthy();
    expect(
      contact.getByRole("button", { name: "Open email app" }),
    ).toBeTruthy();
    const footer = within(screen.getByRole("contentinfo"));
    expect(
      footer
        .getByRole("link", { name: "thelockbox@gmail.com" })
        .getAttribute("href"),
    ).toBe("mailto:thelockbox@gmail.com");
  });

  it("keeps message text and the reply address inside the support email body", () => {
    const draft = new URL(
      getContactDraftUrl(
        "me+test@example.org",
        "Help & feedback?\n#2 + 50% &cc=other@example.org",
      ),
    );
    expect(draft.protocol).toBe("mailto:");
    expect(draft.pathname).toBe("thelockbox@gmail.com");
    expect(draft.searchParams.get("subject")).toBe("The Lockbox support");
    expect(draft.searchParams.get("body")).toBe(
      "Help & feedback?\r\n#2 + 50% &cc=other@example.org\r\n\r\nReply to: me+test@example.org",
    );
    expect(draft.searchParams.has("cc")).toBe(false);
  });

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
      expect(link.classList.contains("rounded-md")).toBe(true);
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

  it("dismisses the mobile menu on Escape and after navigating", async () => {
    const user = userEvent.setup();
    renderRoute("/login");
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await user.keyboard("{Escape}");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
    await user.click(toggle);
    const navigation = within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    );
    await user.click(navigation.getByRole("link", { name: "About" }));
    expect(
      screen.getByRole("heading", { name: "About The Lockbox" }),
    ).toBeTruthy();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps public navigation available in Settings when signed out", async () => {
    const user = userEvent.setup();
    renderRoute("/");
    const settingsLink = screen.getByRole("link", { name: "Settings" });
    const header = within(settingsLink.closest("header"));
    await user.click(settingsLink);

    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(
      header.getByRole("navigation", { name: "Main navigation" }),
    ).toBeTruthy();
    expect(header.getByRole("link", { name: "Login" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Upload" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Profile" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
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

    const appearance = within(
      screen.getByRole("region", { name: "Appearance" }),
    );
    const toggle = appearance.getByRole("button", {
      name: "Switch to dark mode",
    });
    expect(appearance.getAllByRole("button")).toEqual([toggle]);

    await user.click(toggle);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("theme")).toBe("dark");

    expect(
      appearance.getByRole("button", { name: "Switch to light mode" }),
    ).toBe(toggle);
    await user.click(toggle);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("shows only the mode toggle even with a previous accent saved", () => {
    localStorage.setItem("accent", "blue");
    renderRoute("/settings");

    expect(screen.queryByText("Accent color")).toBeNull();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(document.documentElement.hasAttribute("data-accent")).toBe(false);
    expect(
      screen.getByRole("button", { name: /switch to .* mode/i }),
    ).toBeTruthy();
  });
});
