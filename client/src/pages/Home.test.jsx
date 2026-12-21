import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { useAuth } from "../context/useAuth";

vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));

const account = { name: "Test User", email: "user@example.com" };

// Mounts the normal route tree with a controlled session.
function renderWorkspace(path = "/home", user = account, isPending = false) {
  useAuth.mockReturnValue({ user, isPending });
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return within(screen.getByRole("main"));
}

describe("protected workspace", () => {
  it("shows the Upload breadcrumb and returns to the public homepage", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const breadcrumb = within(
      main.getByRole("navigation", { name: "Breadcrumb" }),
    );
    expect(
      main.getByRole("heading", { name: "Upload", level: 1 }),
    ).toBeTruthy();
    expect(breadcrumb.getByText("Upload").getAttribute("aria-current")).toBe(
      "page",
    );

    await user.click(breadcrumb.getByRole("link", { name: "Home" }));

    expect(
      main.getByRole("link", { name: "Open workspace" }).getAttribute("href"),
    ).toBe("/home");
    expect(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    ).toBeTruthy();
  });

  it("previews a renamed file with recipient access and expiry", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const previewButton = main.getByRole("button", {
      name: "Preview transfer",
    });
    expect(previewButton.disabled).toBe(true);
    const details = within(main.getByRole("region", { name: "File details" }));
    expect(details.getAllByText("—")).toHaveLength(2);

    const file = new File(["%PDF-1.7"], "report.pdf", {
      type: "application/pdf",
    });
    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      file,
    );
    expect(main.getByText("report.pdf")).toBeTruthy();
    expect(details.getByText("8 B")).toBeTruthy();
    expect(details.getByText("PDF")).toBeTruthy();

    const filename = main.getByRole("textbox", { name: "File name" });
    expect(filename.value).toBe("report");
    await user.clear(filename);
    await user.type(filename, "Quarterly report");
    await user.selectOptions(
      main.getByLabelText("Who can access it"),
      "person",
    );
    await user.click(previewButton);
    expect(
      main.queryByRole("heading", { name: "Transfer preview" }),
    ).toBeNull();
    await user.type(
      main.getByLabelText("Recipient email"),
      "recipient@example.com",
    );
    await user.selectOptions(main.getByLabelText("Permission"), "download");
    await user.selectOptions(main.getByLabelText("Access expires after"), "7d");
    await user.click(previewButton);

    const summary = within(
      main.getByRole("heading", { name: "Transfer preview" }).parentElement,
    );
    for (const expected of [
      "Quarterly report.pdf",
      "AES-256-GCM",
      "Specific recipient",
      "recipient@example.com",
      "View and download",
      "7 days",
    ]) {
      expect(summary.getByText(expected)).toBeTruthy();
    }

    await user.selectOptions(main.getByLabelText("Who can access it"), "link");
    expect(main.queryByLabelText("Recipient email")).toBeNull();
    expect(
      main.queryByRole("heading", { name: "Transfer preview" }),
    ).toBeNull();
    const expiry = main.getByLabelText("Access expires after");
    expect(expiry.value).toBe("24h");
    expect(
      within(expiry).queryByRole("option", { name: "No expiry" }),
    ).toBeNull();
  });

  it("validates dropped files and allows the selected file to be removed", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const picker = main.getByRole("region", { name: "Select a file" });
    const dropZone = within(picker).getByText("Drag a file here");
    const file = new File(["text"], "notes.txt", { type: "text/plain" });
    const oversized = new File(["text"], "large.txt", { type: "text/plain" });
    Object.defineProperty(oversized, "size", { value: 10 * 1024 * 1024 + 1 });

    fireEvent.drop(dropZone, { dataTransfer: { files: [file, oversized] } });
    expect(main.getByRole("alert").textContent).toBe(
      "Choose one file at a time.",
    );
    fireEvent.drop(dropZone, { dataTransfer: { files: [oversized] } });
    expect(main.getByRole("alert").textContent).toBe(
      "Choose a file that is 10 MB or smaller.",
    );
    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });
    expect(main.queryByRole("alert")).toBeNull();
    expect(main.getByText("notes.txt")).toBeTruthy();

    await user.click(main.getByRole("button", { name: "Remove file" }));
    expect(main.queryByText("notes.txt")).toBeNull();
    expect(
      main.getByRole("button", { name: "Preview transfer" }).disabled,
    ).toBe(true);
  });

  it("switches between Upload and Profile using the workspace navigation", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const navigation = within(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    );
    expect(
      navigation.getAllByRole("link").map((link) => link.textContent),
    ).toEqual(["Upload", "Profile"]);
    expect(
      navigation
        .getByRole("link", { name: "Upload" })
        .getAttribute("aria-current"),
    ).toBe("page");

    await user.click(navigation.getByRole("link", { name: "Profile" }));
    expect(
      navigation
        .getByRole("link", { name: "Profile" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      main.getByRole("heading", { name: "Profile", level: 1 }),
    ).toBeTruthy();
    expect(main.getByText(account.name)).toBeTruthy();
    expect(main.getByText(account.email)).toBeTruthy();
  });

  it("shows Sign out in Settings and keeps signed-in navigation on public pages", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const settingsLink = screen.getByRole("link", { name: "Settings" });
    const header = within(settingsLink.closest("header"));
    const footer = within(screen.getByRole("contentinfo"));
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(footer.queryByRole("link", { name: "Login" })).toBeNull();

    await user.click(settingsLink);
    expect(main.getByRole("heading", { name: "Settings" })).toBeTruthy();
    const accountSettings = within(
      main.getByRole("region", { name: "Account" }),
    );
    const signout = accountSettings.getByRole("button", { name: "Sign out" });
    for (const style of [
      "rounded-md",
      "transition-colors",
      "duration-500",
      "ease-linear",
    ]) {
      expect(signout.classList.contains(style)).toBe(true);
    }
    expect(header.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(
      header.getByRole("navigation", { name: "Workspace navigation" }),
    ).toBeTruthy();
    expect(header.queryByRole("link", { name: "Login" })).toBeNull();

    await user.click(footer.getByRole("link", { name: "About Us" }));
    expect(
      main.getByRole("heading", { name: "About The Lockbox" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();

    await user.click(header.getByRole("link", { name: "Profile" }));
    expect(main.getByRole("heading", { name: "Profile" })).toBeTruthy();
  });

  it("keeps account links hidden while the initial session loads", () => {
    renderWorkspace("/settings", null, true);
    const settingsLink = screen.getByRole("link", { name: "Settings" });
    const header = within(settingsLink.closest("header"));
    const footer = within(screen.getByRole("contentinfo"));
    expect(header.getByRole("link", { name: "Settings" })).toBeTruthy();
    expect(header.queryByRole("link", { name: "Login" })).toBeNull();
    expect(header.queryByRole("link", { name: "Upload" })).toBeNull();
    expect(footer.queryByRole("link", { name: "Login" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it.each(["/home", "/profile"])("requires sign-in at %s", (path) => {
    const main = renderWorkspace(path, null);
    expect(main.getByRole("heading", { name: "Login" })).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Workspace navigation" }),
    ).toBeNull();
  });
});
