import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import api from "../../lib/axios";
import App from "../App";
import { useAuth } from "../context/useAuth";

vi.mock("../components/BinaryBackground", () => ({
  default: ({ spacing, radius }) => (
    <canvas
      aria-hidden="true"
      data-testid="binary-background"
      data-spacing={spacing}
      data-radius={radius}
    />
  ),
}));
vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("../components/DocumentViewer", () => ({
  default: ({ extension }) => <p>Local {extension} preview</p>,
}));
vi.mock("../../lib/axios", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("../../lib/auth-client", () => ({
  authClient: { listAccounts: vi.fn(async () => ({ data: [] })) },
}));

const account = { name: "Test User", email: "user@example.com" };
const uploadedFile = {
  id: "file-id",
  originalName: "renamed.txt",
  sha256: "a".repeat(64),
};

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { files: [] } });
});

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
  it("uploads the renamed multipart file once, then sends the selected recipient settings", async () => {
    api.post
      .mockResolvedValueOnce({ data: { file: uploadedFile } })
      .mockResolvedValueOnce({
        data: {
          message:
            "If an account exists for that email, access has been granted.",
        },
      });
    const user = userEvent.setup();
    const main = renderWorkspace();
    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      new File(["notes"], "notes.txt"),
    );
    await user.clear(main.getByLabelText("File name"));
    await user.type(main.getByLabelText("File name"), "renamed");
    await user.selectOptions(
      main.getByLabelText("Who can access it"),
      "person",
    );
    await user.type(
      main.getByLabelText("Recipient email"),
      "recipient@example.com",
    );
    await user.selectOptions(main.getByLabelText("Permission"), "download");
    expect(api.post).not.toHaveBeenCalled();
    await user.click(main.getByRole("button", { name: "Upload file" }));
    const confirmation = within(
      await main.findByRole("dialog", { name: "File uploaded" }),
    );
    expect(
      confirmation.getByText(
        "If an account exists for that email, access has been granted.",
      ),
    ).toBeTruthy();
    const [[url, body, ...options]] = api.post.mock.calls;
    expect(url).toBe("/files");
    expect(body).toBeInstanceOf(FormData);
    expect(body.get("file").name).toBe("renamed.txt");
    expect(options).toEqual([]);
    expect(api.post).toHaveBeenNthCalledWith(2, "/files/file-id/shares", {
      email: "recipient@example.com",
      permission: "download",
      expiresAt: null,
    });
    expect(confirmation.getByText(uploadedFile.originalName)).toBeTruthy();
    expect(
      confirmation.queryByText(new RegExp(uploadedFile.sha256)),
    ).toBeNull();
    expect(
      api.get.mock.calls.filter(([path]) => path === "/files"),
    ).toHaveLength(2);
    await user.click(confirmation.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(main.queryByRole("dialog")).toBeNull());
    expect(main.getByRole("button", { name: "Upload file" }).disabled).toBe(
      true,
    );
  });

  it("keeps the successful upload visible when link creation fails", async () => {
    api.post
      .mockResolvedValueOnce({ data: { file: uploadedFile } })
      .mockRejectedValueOnce({
        response: { status: 429 },
      });
    const user = userEvent.setup();
    const main = renderWorkspace();
    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      new File(["notes"], "notes.txt"),
    );
    await user.selectOptions(main.getByLabelText("Who can access it"), "link");
    await user.click(main.getByRole("button", { name: "Upload file" }));
    const confirmation = within(
      await main.findByRole("dialog", { name: "File uploaded" }),
    );
    expect(confirmation.getByText(/Too many requests/)).toBeTruthy();
    expect(confirmation.getByText(/The upload succeeded/)).toBeTruthy();
    expect(api.post).toHaveBeenNthCalledWith(2, "/files/file-id/links", {
      permission: "view",
      expiresIn: "24h",
    });
  });

  it("shows a newly issued link inside the upload confirmation", async () => {
    const url = "http://localhost:5173/share/one-time-token";
    api.post
      .mockResolvedValueOnce({ data: { file: uploadedFile } })
      .mockResolvedValueOnce({ data: { shareUrl: url } });
    const user = userEvent.setup();
    const main = renderWorkspace();
    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      new File(["notes"], "notes.txt"),
    );
    await user.selectOptions(main.getByLabelText("Who can access it"), "link");
    await user.click(main.getByRole("button", { name: "Upload file" }));
    const confirmation = within(
      await main.findByRole("dialog", { name: "File uploaded" }),
    );
    expect(confirmation.getByText(url)).toBeTruthy();
    const clipboard = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(confirmation.getByRole("button", { name: "Copy link" }));
    expect(clipboard).toHaveBeenCalledWith(url);
    expect(confirmation.getByRole("status").textContent).toBe("Copied.");
    clipboard.mockRestore();
    await user.click(confirmation.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(main.queryByText(url)).toBeNull());
  });

  it("shows a button spinner, prevents duplicate uploads, and explains the size error in a dialog", async () => {
    let reject;
    api.post.mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
    const user = userEvent.setup();
    const main = renderWorkspace();
    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      new File(["notes"], "notes.txt"),
    );
    const submit = main.getByRole("button", { name: "Upload file" });
    await user.click(submit);
    expect(submit.disabled).toBe(true);
    expect(submit.getAttribute("aria-busy")).toBe("true");
    expect(submit.querySelector("svg").getAttribute("class")).toContain(
      "animate-spin",
    );
    expect(main.queryByRole("dialog")).toBeNull();
    await user.click(submit);
    expect(api.post).toHaveBeenCalledTimes(1);
    reject({ response: { status: 413 } });
    const error = within(
      await main.findByRole("dialog", { name: "Upload failed" }),
    );
    expect(error.getByText(/10 MB limit/)).toBeTruthy();
    await user.click(error.getByRole("button", { name: "Done" }));
    expect(submit.disabled).toBe(false);
  });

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
    ).toBe("/profile");
    expect(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    ).toBeTruthy();
    await user.click(main.getByRole("link", { name: "Open workspace" }));
    expect(
      main.getByRole("heading", { name: "Profile", level: 1 }),
    ).toBeTruthy();
  });

  it("validates recipient details before uploading and keeps link expiry options", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const submit = main.getByRole("button", {
      name: "Upload file",
    });
    expect(submit.disabled).toBe(true);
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
    await user.click(submit);
    expect(api.post).not.toHaveBeenCalled();
    expect(main.queryByRole("dialog")).toBeNull();
    await user.type(
      main.getByLabelText("Recipient email"),
      "recipient@example.com",
    );
    await user.selectOptions(main.getByLabelText("Permission"), "download");
    await user.selectOptions(main.getByLabelText("Access expires after"), "7d");
    expect(main.getByLabelText("Access expires after").value).toBe("7d");
    expect(main.queryByRole("button", { name: "Preview transfer" })).toBeNull();

    await user.selectOptions(main.getByLabelText("Who can access it"), "link");
    expect(main.queryByLabelText("Recipient email")).toBeNull();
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
    expect(screen.getByRole("alert").textContent).toBe(
      "Choose one file at a time.",
    );
    await user.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.drop(dropZone, { dataTransfer: { files: [oversized] } });
    expect(screen.getByRole("alert").textContent).toBe(
      "Choose a file that is 10 MB or smaller.",
    );
    await user.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.drop(dropZone, { dataTransfer: { files: [file] } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(main.getByText("notes.txt")).toBeTruthy();

    await user.click(main.getByRole("button", { name: "Remove file" }));
    expect(main.queryByText("notes.txt")).toBeNull();
    expect(main.getByRole("button", { name: "Upload file" }).disabled).toBe(
      true,
    );
  });

  it("previews a local file in a dialog and lets the user replace it", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const input = main.getByLabelText("Select a file", { selector: "input" });
    const text = new File(["<strong>Draft</strong>"], "notes.txt");
    await user.upload(input, text);

    const controls = within(
      main.getByRole("group", { name: "Selected file actions" }),
    );
    await user.click(controls.getByRole("button", { name: "Preview file" }));
    const dialog = within(main.getByRole("dialog", { name: "Preview file" }));
    expect((await dialog.findByText("<strong>Draft</strong>")).tagName).toBe(
      "PRE",
    );
    expect(api.get.mock.calls.map(([path]) => path)).toEqual(["/files"]);
    expect(api.post).not.toHaveBeenCalled();

    await user.click(dialog.getByRole("button", { name: "Close preview" }));
    expect(main.queryByRole("dialog")).toBeNull();
    const openPicker = vi.spyOn(input, "click");
    await user.click(controls.getByRole("button", { name: "Replace file" }));
    expect(openPicker).toHaveBeenCalledOnce();

    await user.upload(input, new File(["document"], "draft.pdf"));
    expect(main.getByText("draft.pdf")).toBeTruthy();
    const preview = controls.getByRole("button", { name: "Preview file" });
    expect(preview.hasAttribute("aria-disabled")).toBe(false);
    await user.click(preview);
    const pdf = within(main.getByRole("dialog", { name: "Preview file" }));
    expect(await pdf.findByText("Local .pdf preview")).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual(["/files"]);
    expect(api.post).not.toHaveBeenCalled();
    await user.click(pdf.getByRole("button", { name: "Close preview" }));
    await user.click(controls.getByRole("button", { name: "Remove file" }));
    expect(main.queryByText("draft.pdf")).toBeNull();
    expect(main.getByRole("button", { name: "Browse files" })).toBeTruthy();
  });

  it("switches between Upload, All Files, and Profile using the workspace navigation", async () => {
    const user = userEvent.setup();
    const main = renderWorkspace();
    const navigation = within(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    );
    const canvas = main.getByTestId("binary-background");
    expect(canvas.dataset.spacing).toBe("20");
    expect(canvas.dataset.radius).toBe("200");
    expect(
      navigation.getAllByRole("link").map((link) => link.textContent),
    ).toEqual(["Upload", "All Files", "Profile", "Activity"]);
    expect(
      navigation
        .getByRole("link", { name: "Upload" })
        .getAttribute("aria-current"),
    ).toBe("page");

    await user.click(navigation.getByRole("link", { name: "All Files" }));
    expect(
      main.getByRole("heading", { name: "All Files", level: 1 }),
    ).toBeTruthy();
    const breadcrumb = main.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb.querySelector('[aria-current="page"]').textContent).toBe(
      "All Files",
    );
    expect(main.getByRole("region", { name: "Shared with me" })).toBeTruthy();

    await user.click(navigation.getByRole("link", { name: "Profile" }));
    expect(
      navigation
        .getByRole("link", { name: "Profile" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      main.getByRole("heading", { name: "Profile", level: 1 }),
    ).toBeTruthy();
    expect(main.getByDisplayValue(account.name)).toBeTruthy();
    expect(main.getByText(account.email)).toBeTruthy();
    expect(main.getByTestId("binary-background")).toBe(canvas);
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

  it("keeps the public navbar in place while login refreshes the session", () => {
    const app = (
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>
    );
    useAuth.mockReturnValue({ user: null, isPending: false });
    const { rerender } = render(app);
    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });
    const header = within(navigation.closest("header"));

    useAuth.mockReturnValue({ user: null, isPending: true });
    rerender(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    expect(header.getByRole("navigation", { name: "Main navigation" })).toBe(
      navigation,
    );
    expect(header.getByRole("link", { name: "Login" })).toBeTruthy();
    expect(header.getByRole("link", { name: "Sign up" })).toBeTruthy();
    expect(header.queryByRole("link", { name: "Upload" })).toBeNull();
  });

  it("keeps the header while a workspace refresh checks the session", () => {
    renderWorkspace("/activity", null, true);
    const navigation = screen.getByRole("navigation", {
      name: "Main navigation",
    });
    const header = within(navigation.closest("header"));
    expect(within(navigation).getByRole("status").textContent).toBe(
      "Checking your session…",
    );
    expect(header.getByRole("link", { name: "Settings" })).toBeTruthy();
    expect(header.queryByRole("link", { name: "Login" })).toBeNull();
    expect(header.queryByRole("link", { name: "Upload" })).toBeNull();
  });

  it.each(["/home", "/files", "/files/file-id/access", "/profile"])(
    "requires sign-in at %s",
    (path) => {
      const main = renderWorkspace(path, null);
      expect(main.getByRole("heading", { name: "Login" })).toBeTruthy();
      expect(
        screen.queryByRole("navigation", { name: "Workspace navigation" }),
      ).toBeNull();
      expect(api.get).not.toHaveBeenCalled();
    },
  );
});
