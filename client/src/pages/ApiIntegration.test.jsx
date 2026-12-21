import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "../../lib/auth-client";
import api from "../../lib/axios";
import App from "../App";
import { useAuth } from "../context/useAuth";

vi.mock("../components/BinaryBackground", () => ({ default: () => null }));
vi.mock("../context/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("../../lib/axios", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("../../lib/auth-client", () => ({
  authClient: {
    listAccounts: vi.fn(),
    updateUser: vi.fn(),
    changePassword: vi.fn(),
    admin: {
      listUsers: vi.fn(),
      setRole: vi.fn(),
      banUser: vi.fn(),
      unbanUser: vi.fn(),
    },
  },
}));

const account = {
  id: "owner",
  name: "Owner",
  email: "owner@example.com",
  role: "user",
};
const file = {
  id: "file-id",
  originalName: "notes.txt",
  mimeType: "text/plain",
  sizeBytes: 24,
  sha256: "a".repeat(64),
  createdAt: "2026-12-05T10:00:00.000Z",
};
const receivedFile = {
  ...file,
  id: "received-id",
  originalName: "Read only notes.txt",
  shareId: "received-share-id",
  permission: "view",
  expiresAt: null,
  sharedAt: "2026-12-06T12:00:00.000Z",
  owner: { id: "sender", name: "Sender", email: "sender@example.com" },
};
const share = {
  id: "share-id",
  recipient: { email: "reader@example.com" },
  permission: "view",
  expiresAt: null,
};
const link = {
  id: "link-id",
  permission: "download",
  expiresAt: "2037-01-01T00:00:00Z",
  accessCount: 3,
};
const log = {
  id: "log-id",
  action: "FILE_UPLOAD",
  resourceType: "file",
  success: true,
  createdAt: file.createdAt,
};

// Uses the normal route tree while isolating the backend calls.
function openPage(path, user = account) {
  useAuth.mockReturnValue({ user, isPending: false });
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return within(screen.getByRole("main"));
}

// Records the saved filename and object URL lifecycle without opening a download.
function mockDownload(filename) {
  const create = vi.fn(() => "blob:download");
  const revoke = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  const download = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function () {
      expect(this.download).toBe(filename);
    });
  return { create, revoke, download };
}

beforeEach(() => {
  vi.resetAllMocks();
  api.get.mockResolvedValue({ data: { files: [] } });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("file API integration", () => {
  it.each(["/share/", "/s/"])(
    "labels the share breadcrumb at %s",
    async (path) => {
      api.get.mockResolvedValueOnce({ data: { file, link } });
      const main = openPage(`${path}sample-token`, null);
      const breadcrumb = main.getByRole("navigation", { name: "Breadcrumb" });
      expect(
        breadcrumb.querySelector('[aria-current="page"]').textContent,
      ).toBe("Shared file");
      expect(breadcrumb.textContent).not.toContain("sample-token");
      await main.findByRole("button", { name: "Download" });
    },
  );

  it("downloads a permitted public file as a blob and releases its object URL", async () => {
    const attachment = new Blob(["Sample text"], { type: "text/plain" });
    api.get
      .mockResolvedValueOnce({ data: { file, link } })
      .mockResolvedValueOnce({ data: attachment });
    const { create, revoke, download } = mockDownload(file.originalName);
    const user = userEvent.setup();
    const main = openPage("/share/token", null);
    await user.click(await main.findByRole("button", { name: "Download" }));
    expect(api.get).toHaveBeenNthCalledWith(2, "/public/links/token/download", {
      responseType: "blob",
      withCredentials: false,
    });
    expect(create).toHaveBeenCalledWith(attachment);
    expect(download).toHaveBeenCalledOnce();
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:download"));
  });

  it("lists owned and received files and applies the recipient's preview and download permissions", async () => {
    const downloadable = {
      ...receivedFile,
      id: "downloadable-id",
      shareId: "downloadable-share-id",
      originalName: "Downloadable notes.txt",
      permission: "download",
      expiresAt: "2037-01-01T00:00:00.000Z",
    };
    const attachment = new Blob(["Shared notes"], { type: "text/plain" });
    const responses = {
      "/files": { files: [file] },
      "/files/shared-with-me": { files: [receivedFile, downloadable] },
      "/files/received-id/preview": attachment,
      "/files/downloadable-id/download": attachment,
    };
    api.get.mockImplementation(async (path) => ({ data: responses[path] }));
    const { create, revoke, download } = mockDownload(
      downloadable.originalName,
    );
    const user = userEvent.setup();
    const main = openPage("/files");
    const owned = within(main.getByRole("region", { name: "My files" }));
    const received = within(
      main.getByRole("region", { name: "Shared with me" }),
    );
    expect(await owned.findByText(file.originalName)).toBeTruthy();
    expect(owned.getByRole("button", { name: "Manage access" })).toBeTruthy();
    const viewOnly = within(
      (await received.findByText(receivedFile.originalName)).closest("li"),
    );
    const canDownload = within(
      received.getByText(downloadable.originalName).closest("li"),
    );
    expect(api.get).toHaveBeenCalledWith(
      "/files/shared-with-me",
      expect.objectContaining({ withCredentials: true }),
    );
    expect(viewOnly.getByText("Shared by Sender")).toBeTruthy();
    expect(viewOnly.getByText("View only")).toBeTruthy();
    expect(viewOnly.queryByRole("button", { name: "Download" })).toBeNull();
    expect(canDownload.getByText("View and download")).toBeTruthy();
    expect(canDownload.getByText(/Expires at/)).toBeTruthy();
    for (const action of [
      "Manage access",
      "Delete file",
      "Copy SHA-256",
      "Verify integrity",
    ]) {
      expect(received.queryByRole("button", { name: action })).toBeNull();
    }

    await user.click(viewOnly.getByRole("button", { name: "Preview file" }));
    expect(await viewOnly.findByText("Shared notes")).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith("/files/received-id/preview", {
      responseType: "blob",
      withCredentials: true,
    });
    await user.click(canDownload.getByRole("button", { name: "Download" }));
    expect(api.get).toHaveBeenCalledWith("/files/downloadable-id/download", {
      responseType: "blob",
      withCredentials: true,
    });
    expect(create).toHaveBeenCalledWith(attachment);
    expect(download).toHaveBeenCalledOnce();
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:download"));
  });

  it("refreshes incoming shares when a file is no longer available", async () => {
    api.get
      .mockResolvedValueOnce({ data: { files: [file] } })
      .mockResolvedValueOnce({ data: { files: [receivedFile] } })
      .mockRejectedValueOnce({ response: { status: 404 } });
    const user = userEvent.setup();
    const main = openPage("/files");
    const received = within(
      main.getByRole("region", { name: "Shared with me" }),
    );
    await user.click(
      await received.findByRole("button", { name: "Preview file" }),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "This item is unavailable or you no longer have access.",
    );
    expect(
      await received.findByText(
        "Files people share with you will appear here.",
      ),
    ).toBeTruthy();
    expect(received.queryByText(receivedFile.originalName)).toBeNull();
    expect(main.getByText(file.originalName)).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/shared-with-me",
      "/files/received-id/preview",
      "/files/shared-with-me",
    ]);
  });

  it("reloads both file lists if the session changes to a different account", async () => {
    api.get
      .mockResolvedValueOnce({ data: { files: [file] } })
      .mockResolvedValueOnce({ data: { files: [receivedFile] } });
    useAuth.mockReturnValue({ user: account, isPending: false });
    const { rerender } = render(
      <MemoryRouter initialEntries={["/files"]}>
        <App />
      </MemoryRouter>,
    );
    const main = within(screen.getByRole("main"));
    expect(await main.findByText(receivedFile.originalName)).toBeTruthy();
    expect(main.getByText(file.originalName)).toBeTruthy();

    useAuth.mockReturnValue({
      user: { ...account, id: "new-account" },
      isPending: false,
    });
    rerender(
      <MemoryRouter initialEntries={["/files"]}>
        <App />
      </MemoryRouter>,
    );

    expect(main.queryByText(receivedFile.originalName)).toBeNull();
    expect(main.queryByText(file.originalName)).toBeNull();
    expect(
      await main.findByText("Your uploaded files will appear here."),
    ).toBeTruthy();
    expect(
      await main.findByText("Files people share with you will appear here."),
    ).toBeTruthy();
  });

  it("verifies a file and only deletes it after confirming in the dialog", async () => {
    let owned = [file];
    api.get.mockImplementation(async (path) => ({
      data: { files: path === "/files" ? owned : [] },
    }));
    api.post.mockResolvedValue({
      data: { verified: true, sha256: file.sha256 },
    });
    const deletion = Promise.withResolvers();
    api.delete.mockImplementation(async () => {
      await deletion.promise;
      owned = [];
    });
    const user = userEvent.setup();
    const main = openPage("/home");
    const list = within(main.getByRole("region", { name: "My files" }));
    expect(await list.findByText(file.originalName)).toBeTruthy();
    await user.click(
      await list.findByRole("button", { name: "Verify integrity" }),
    );
    const notice = within(await screen.findByLabelText("Messages"));
    expect(notice.getByRole("status").textContent).toBe(
      "File integrity verified.",
    );
    expect(list.queryByText("File integrity verified.")).toBeNull();
    await user.click(notice.getByRole("button", { name: "Dismiss message" }));
    expect(screen.queryByText("File integrity verified.")).toBeNull();
    expect(api.post).toHaveBeenCalledWith("/files/file-id/verify");
    const remove = list.getByRole("button", { name: "Delete file" });
    await user.click(remove);
    const dialog = () =>
      within(main.getByRole("dialog", { name: "Delete file" }));
    expect(dialog().getByText(file.originalName)).toBeTruthy();
    expect(api.delete).not.toHaveBeenCalled();
    await user.click(dialog().getByRole("button", { name: "Cancel" }));
    expect(main.queryByRole("dialog")).toBeNull();
    expect(list.getByText(file.originalName)).toBeTruthy();
    expect(api.delete).not.toHaveBeenCalled();

    await user.click(remove);
    const confirm = dialog().getByRole("button", { name: "Delete file" });
    await user.click(confirm);
    expect(confirm.getAttribute("aria-busy")).toBe("true");
    expect(dialog().getByRole("button", { name: "Cancel" }).disabled).toBe(
      true,
    );
    expect(api.delete).toHaveBeenCalledExactlyOnceWith("/files/file-id");
    await act(async () => deletion.resolve());
    expect(
      await list.findByText("Your uploaded files will appear here."),
    ).toBeTruthy();
    expect(main.queryByRole("dialog")).toBeNull();
  });

  it("shows six icon actions, puts loading feedback beside My files or in the active button, and copies the hidden hash", async () => {
    let finishList;
    let finishPreview;
    api.get
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishList = resolve;
        }),
      )
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishPreview = resolve;
        }),
      );
    const user = userEvent.setup();
    const clipboard = vi.spyOn(navigator.clipboard, "writeText");
    const main = openPage("/home");
    const list = within(main.getByRole("region", { name: "My files" }));
    const heading = list.getByRole("heading", { name: "My files" });
    expect(
      within(heading.parentElement).getByRole("status").querySelector("svg"),
    ).toBeTruthy();
    expect(main.queryByText("Shared with me")).toBeNull();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual(["/files"]);

    finishList({ data: { files: [file] } });
    const group = within(
      await list.findByRole("group", { name: "File actions" }),
    );
    expect(
      group
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual([
      "Preview file",
      "Download",
      "Manage access",
      "Copy SHA-256",
      "Verify integrity",
      "Delete file",
    ]);
    expect(list.queryByRole("button", { name: "View details" })).toBeNull();
    expect(list.queryByText(file.sha256)).toBeNull();
    expect(
      list.getByText(file.originalName).parentElement.querySelector("time")
        .textContent,
    ).toMatch(/\d{1,2}:\d{2}(?:\s|$)/);

    const previewButton = group.getByRole("button", { name: "Preview file" });
    await user.click(previewButton);
    expect(previewButton.getAttribute("aria-busy")).toBe("true");
    expect(previewButton.querySelector("svg").getAttribute("class")).toContain(
      "animate-spin",
    );
    expect(
      group.getByRole("button", { name: "Download" }).hasAttribute("aria-busy"),
    ).toBe(false);
    finishPreview({ data: { text: async () => "Preview text" } });
    expect(await list.findByText("Preview text")).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/file-id/preview",
    ]);

    await user.click(group.getByRole("button", { name: "Copy SHA-256" }));
    expect(clipboard).toHaveBeenCalledWith(file.sha256);
    expect(screen.getByRole("status").textContent).toBe("File hash copied.");
    expect(list.queryByText("File hash copied.")).toBeNull();
    expect(list.queryByText(file.sha256)).toBeNull();
  });

  it("grants access by email and lets the owner update or revoke it", async () => {
    let shares = [];
    api.get.mockImplementation(async (path) => ({
      data: {
        "/files": { files: [file] },
        "/files/shared-with-me": { files: [] },
        "/files/file-id/shares": { shares },
        "/files/file-id/links": { links: [] },
      }[path],
    }));
    const confirmation =
      "If an account exists for that email, access has been granted.";
    api.post.mockImplementation(async (_, { email, permission, expiresAt }) => {
      shares = [{ ...share, recipient: { email }, permission, expiresAt }];
      return { data: { message: confirmation } };
    });
    api.patch.mockImplementation(async (_, changes) => {
      shares = [{ ...shares[0], ...changes }];
      return { data: { share: shares[0] } };
    });
    api.delete.mockImplementation(async () => {
      shares = [{ ...shares[0], revokedAt: new Date().toISOString() }];
    });
    const user = userEvent.setup();
    const main = openPage("/files");
    await user.click(
      await main.findByRole("button", { name: "Manage access" }),
    );
    const access = within(
      await main.findByRole("dialog", { name: "Manage access" }),
    );
    expect(access.getByText(file.originalName)).toBeTruthy();
    const people = within(access.getByRole("region", { name: "People" }));
    await people.findByText("No recipient access has been recorded.");

    const email = "recipient@example.com";
    const expiry = people.getByLabelText("Expires at (optional)");
    const grant = people.getByRole("button", { name: "Grant access" });
    await user.type(people.getByLabelText("Recipient email"), email);
    fireEvent.change(expiry, { target: { value: "2010-01-01T12:00" } });
    await user.click(grant);
    expect(access.getByRole("alert").textContent).toBe(
      "Choose an expiry in the future or leave it blank.",
    );
    expect(api.post).not.toHaveBeenCalled();

    const localExpiry = "2037-02-19T11:30";
    fireEvent.change(expiry, { target: { value: localExpiry } });
    await user.click(grant);
    expect(api.post).toHaveBeenCalledWith("/files/file-id/shares", {
      email,
      permission: "view",
      expiresAt: new Date(localExpiry).toISOString(),
    });
    expect(access.getByText(confirmation)).toBeTruthy();

    const row = within((await people.findByText(email)).closest("li"));
    expect(row.getByText("Active")).toBeTruthy();
    expect(row.getByLabelText("Expires at (optional)").value).toBe(localExpiry);
    await user.selectOptions(row.getByLabelText("Permission"), "download");
    fireEvent.change(row.getByLabelText("Expires at (optional)"), {
      target: { value: "" },
    });
    await user.click(row.getByRole("button", { name: "Save changes" }));
    expect(api.patch).toHaveBeenCalledWith("/shares/share-id", {
      permission: "download",
      expiresAt: null,
    });
    expect(await access.findByText("Access settings saved.")).toBeTruthy();
    expect(row.getByLabelText("Permission").value).toBe("download");
    expect(row.getByLabelText("Expires at (optional)").value).toBe("");

    await user.click(row.getByRole("button", { name: "Revoke access" }));
    expect(api.delete).toHaveBeenCalledWith("/shares/share-id");
    expect(await row.findByText("Revoked")).toBeTruthy();
    expect(row.queryByRole("button", { name: "Save changes" })).toBeNull();
    await user.click(access.getByRole("button", { name: "Done" }));
    expect(main.queryByRole("dialog", { name: "Manage access" })).toBeNull();
  });

  it("manages share links in the access dialog and displays the one-time URL", async () => {
    const responses = {
      "/files": { files: [file] },
      "/files/file-id/shares": { shares: [] },
      "/files/file-id/links": { links: [link] },
    };
    api.get.mockImplementation(async (path) => ({ data: responses[path] }));
    api.delete.mockResolvedValue({});
    const url = "http://localhost:5173/share/one-time-token";
    const createLink = Promise.withResolvers();
    api.post.mockReturnValueOnce(createLink.promise);
    const user = userEvent.setup();
    const main = openPage("/home");
    await user.click(
      await main.findByRole("button", { name: "Manage access" }),
    );
    const access = within(
      await main.findByRole("dialog", { name: "Manage access" }),
    );
    const links = within(access.getByRole("region", { name: "Share links" }));
    await links.findByRole("button", { name: "Revoke access" });
    await user.selectOptions(
      links.getByLabelText("Access expires after"),
      "7d",
    );
    const createButton = links.getByRole("button", { name: "Create link" });
    await user.click(createButton);
    expect(createButton.getAttribute("aria-busy")).toBe("true");
    await act(async () =>
      createLink.resolve({ data: { link, shareUrl: url } }),
    );
    expect(await links.findByText(url)).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith("/files/file-id/links", {
      permission: "view",
      expiresIn: "7d",
    });
    const clipboard = Promise.withResolvers();
    vi.spyOn(navigator.clipboard, "writeText").mockReturnValueOnce(
      clipboard.promise,
    );
    const copyButton = links.getByRole("button", { name: "Copy link" });
    await user.click(copyButton);
    expect(copyButton.getAttribute("aria-busy")).toBe("true");
    await act(async () => clipboard.resolve());
    expect(access.getByText("Copied.")).toBeTruthy();
    expect(links.queryByText("Copied.")).toBeNull();
    await user.click(
      await links.findByRole("button", { name: "Revoke access" }),
    );
    expect(api.delete).toHaveBeenCalledWith("/links/link-id");
    expect(links.queryByText(url)).toBeNull();
  });

  it.each(["/share/token", "/s/token"])(
    "previews a view-only link at %s without sign-in",
    async (path) => {
      api.get
        .mockResolvedValueOnce({
          data: { file, link: { ...link, permission: "view" } },
        })
        .mockResolvedValueOnce({
          data: { text: async () => "<p>Sample text</p>" },
        });
      const user = userEvent.setup();
      const main = openPage(path, null);
      expect(await main.findByText(file.originalName)).toBeTruthy();
      expect(main.queryByRole("button", { name: "Download" })).toBeNull();
      await user.click(main.getByRole("button", { name: "Preview file" }));
      expect((await main.findByText("<p>Sample text</p>")).tagName).toBe("PRE");
      expect(api.get).toHaveBeenNthCalledWith(
        1,
        "/public/links/token",
        expect.objectContaining({ withCredentials: false }),
      );
      expect(api.get).toHaveBeenNthCalledWith(
        2,
        "/public/links/token/preview",
        { responseType: "blob", withCredentials: false },
      );
    },
  );

  it("keeps the retry button visible and loading after a public link error", async () => {
    const retry = Promise.withResolvers();
    api.get
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockReturnValueOnce(retry.promise);
    const user = userEvent.setup();
    const main = openPage("/share/revoked", null);
    expect((await screen.findByRole("alert")).textContent).toBe(
      "This share link is unavailable.",
    );
    const button = main.getByRole("button", { name: "Try again" });
    await user.click(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    await act(async () => retry.resolve({ data: { file, link } }));
    expect(main.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps navigation available when a page cannot render and retries the page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.get.mockResolvedValueOnce({ data: { files: [null] } });
    const user = userEvent.setup();
    const main = openPage("/home");
    expect(
      await main.findByRole("heading", { name: "This page couldn’t load" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    ).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(
      /Something went wrong loading this page/,
    );
    await user.click(main.getByRole("button", { name: "Try again" }));
    expect(
      await main.findByText("Your uploaded files will appear here."),
    ).toBeTruthy();
  });
});

describe("account API integration", () => {
  it("refreshes an expired session before returning the user to login", async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } });
    const refreshSession = vi.fn(async () => {
      useAuth.mockReturnValue({ user: null, isPending: false });
    });
    useAuth.mockReturnValue({
      user: account,
      isPending: false,
      refreshSession,
    });
    render(
      <MemoryRouter initialEntries={["/activity"]}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { name: "Login" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(
      "Your session expired. Sign in again.",
    );
    expect(refreshSession).toHaveBeenCalledOnce();
  });

  it("updates the name and uses Better Auth for credential password changes", async () => {
    authClient.listAccounts.mockResolvedValue({
      data: [{ providerId: "credential" }],
    });
    const saveName = Promise.withResolvers();
    authClient.updateUser.mockReturnValueOnce(saveName.promise);
    authClient.changePassword.mockResolvedValue({ data: {} });
    const user = userEvent.setup();
    const main = openPage("/profile");
    const name = main.getByDisplayValue(account.name);
    await user.clear(name);
    await user.type(name, "New display name");
    const nameButton = main.getByRole("button", { name: "Save name" });
    await user.click(nameButton);
    expect(nameButton.getAttribute("aria-busy")).toBe("true");
    expect(authClient.updateUser).toHaveBeenCalledWith({
      name: "New display name",
    });
    await act(async () => saveName.resolve({ data: {} }));
    expect(screen.getByText("Display name saved.")).toBeTruthy();
    expect(main.queryByText("Display name saved.")).toBeNull();
    await user.type(
      await main.findByLabelText("Current password"),
      "old-password",
    );
    await user.type(main.getByLabelText("New password"), "new-password");
    await user.click(main.getByRole("button", { name: "Change password" }));
    expect(authClient.changePassword).toHaveBeenCalledWith({
      currentPassword: "old-password",
      newPassword: "new-password",
      revokeOtherSessions: true,
    });
    expect(main.getByLabelText("New password").value).toBe("");
  });

  it("loads Activity in pages of ten and stops after the last page", async () => {
    const nextPage = Promise.withResolvers();
    api.get
      .mockResolvedValueOnce({
        data: {
          logs: Array.from({ length: 10 }, (_, i) => ({
            ...log,
            id: `upload-${i}`,
          })),
          pagination: { page: 1, totalPages: 3 },
        },
      })
      .mockReturnValueOnce(nextPage.promise)
      .mockResolvedValueOnce({
        data: {
          logs: [
            { ...log, id: "delete-0", action: "FILE_DELETE" },
            { ...log, id: "delete-1", action: "FILE_DELETE" },
          ],
          pagination: { page: 3, totalPages: 3 },
        },
      });
    const user = userEvent.setup();
    const main = openPage("/activity");
    expect(await main.findAllByText("File upload")).toHaveLength(10);
    expect(api.get).toHaveBeenLastCalledWith(
      "/audit-logs",
      expect.objectContaining({ params: { page: 1, limit: 10 } }),
    );
    const next = main.getByRole("button", { name: "Next" });
    await user.click(next);
    expect(next.getAttribute("aria-busy")).toBe("true");
    expect(main.getAllByText("File upload")).toHaveLength(10);
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith(
        "/audit-logs",
        expect.objectContaining({ params: { page: 2, limit: 10 } }),
      ),
    );
    await act(async () =>
      nextPage.resolve({
        data: {
          logs: Array.from({ length: 10 }, (_, i) => ({
            ...log,
            id: `download-${i}`,
            action: "FILE_DOWNLOAD",
          })),
          pagination: { page: 2, totalPages: 3 },
        },
      }),
    );
    expect(next.hasAttribute("aria-busy")).toBe(false);
    expect(main.getAllByText("File download")).toHaveLength(10);
    expect(main.queryByText("File upload")).toBeNull();
    expect(main.getByText("Page 2 / 3")).toBeTruthy();
    await user.click(next);
    expect(await main.findAllByText("File deleted")).toHaveLength(2);
    expect(api.get).toHaveBeenLastCalledWith(
      "/audit-logs",
      expect.objectContaining({ params: { page: 3, limit: 10 } }),
    );
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await user.click(next);
    expect(api.get).toHaveBeenCalledTimes(3);
  });

  it("shows an activity spinner, readable action labels, and the weekday without resource IDs", async () => {
    let resolve;
    api.get.mockReturnValueOnce(
      new Promise((finish) => {
        resolve = finish;
      }),
    );
    const main = openPage("/activity");
    const status = main.getByRole("status");
    expect(status.querySelector("svg").getAttribute("class")).toContain(
      "animate-spin",
    );
    expect(
      within(status).getByText("Loading…").classList.contains("sr-only"),
    ).toBe(true);

    const createdAt = new Date(2026, 11, 5, 14, 30).toISOString();
    resolve({
      data: {
        logs: [
          { ...log, createdAt, resourceId: "private-file-id" },
          { ...log, id: "login", action: "AUTH_SIGN_IN", resourceType: "auth" },
          {
            ...log,
            id: "signup",
            action: "AUTH_SIGN_UP",
            resourceType: "user",
          },
        ],
        pagination: { totalPages: 1 },
      },
    });

    const table = within(await main.findByRole("table"));
    const weekday = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
    }).format(new Date(createdAt));
    expect(table.getByText("Login")).toBeTruthy();
    expect(table.getByText("Sign up")).toBeTruthy();
    expect(table.getByText("File")).toBeTruthy();
    const row = within(table.getByText("File upload").closest("tr"));
    expect(row.getByText(new RegExp(weekday)).closest("time").dateTime).toBe(
      createdAt,
    );
    expect(table.queryByText("private-file-id")).toBeNull();
    expect(main.queryByRole("status")).toBeNull();
  });

  it("filters admin logs and applies user changes through Better Auth", async () => {
    api.get.mockResolvedValue({
      data: { logs: [log], pagination: { totalPages: 1 } },
    });
    authClient.admin.listUsers.mockResolvedValue({
      data: {
        users: [
          account,
          { id: "other", email: "other@example.com", role: "user" },
        ],
        total: 2,
      },
    });
    const roleChange = Promise.withResolvers();
    authClient.admin.setRole.mockReturnValueOnce(roleChange.promise);
    authClient.admin.banUser.mockResolvedValue({ data: {} });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    const main = openPage("/admin", { ...account, role: "admin" });
    await user.selectOptions(
      await main.findByRole("combobox", { name: /Role.*other@example.com/ }),
      "admin",
    );
    const saveRole = main.getByRole("button", { name: "Save role" });
    await user.click(saveRole);
    expect(saveRole.getAttribute("aria-busy")).toBe("true");
    expect(
      main.getByRole("button", { name: "Ban" }).hasAttribute("aria-busy"),
    ).toBe(false);
    expect(authClient.admin.setRole).toHaveBeenCalledWith({
      userId: "other",
      role: "admin",
    });
    await act(async () => roleChange.resolve({ data: {} }));
    await user.click(await main.findByRole("button", { name: "Ban" }));
    expect(authClient.admin.banUser).toHaveBeenCalledWith({ userId: "other" });
    await user.selectOptions(main.getByLabelText("Action"), "FILE_UPLOAD");
    await user.click(main.getByRole("button", { name: "Apply filters" }));
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith(
        "/admin/audit-logs",
        expect.objectContaining({
          params: expect.objectContaining({ action: "FILE_UPLOAD", page: 1 }),
        }),
      ),
    );
  });
});
