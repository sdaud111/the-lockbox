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
vi.mock("../components/DocumentViewer", () => ({
  default: ({ extension, blob }) => (
    <p>
      {extension} preview · {blob.size} bytes
    </p>
  ),
}));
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
    expect(owned.getByRole("link", { name: "Manage access" })).toBeTruthy();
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
    for (const action of ["Delete file", "Copy SHA-256", "Verify integrity"]) {
      expect(received.queryByRole("button", { name: action })).toBeNull();
    }
    expect(received.queryByRole("link", { name: "Manage access" })).toBeNull();

    const preview = viewOnly.getByRole("link", { name: "Preview file" });
    expect(preview.getAttribute("href")).toBe("/files/received-id/preview");
    expect(preview.getAttribute("target")).toBe("_blank");
    expect(preview.relList.contains("noopener")).toBe(true);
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
      .mockResolvedValueOnce({
        data: { files: [{ ...receivedFile, permission: "download" }] },
      })
      .mockRejectedValueOnce({ response: { status: 404 } });
    const user = userEvent.setup();
    const main = openPage("/files");
    const received = within(
      main.getByRole("region", { name: "Shared with me" }),
    );
    await user.click(await received.findByRole("button", { name: "Download" }));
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
      "/files/received-id/download",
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

  it("reuses file lists when switching pages and reloads the owned list after an upload", async () => {
    const uploaded = { ...file, id: "new-id", originalName: "new.txt" };
    let owned = [file];
    api.get.mockImplementation(async (path) => ({
      data: { files: path === "/files" ? owned : [] },
    }));
    api.post.mockImplementation(async () => {
      owned = [uploaded, ...owned];
      return { data: { file: uploaded } };
    });
    const user = userEvent.setup();
    const main = openPage("/home");
    const navigation = within(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    );
    expect(await main.findByText(file.originalName)).toBeTruthy();
    await user.click(navigation.getByRole("link", { name: "All Files" }));
    expect(main.getByText(file.originalName)).toBeTruthy();
    await main.findByText("Files people share with you will appear here.");
    await user.click(navigation.getByRole("link", { name: "Upload" }));
    expect(main.getByText(file.originalName)).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/shared-with-me",
    ]);

    await user.upload(
      main.getByLabelText("Select a file", { selector: "input" }),
      new File(["Sample"], "new.txt", { type: "text/plain" }),
    );
    await user.click(main.getByRole("button", { name: "Upload file" }));
    const confirmation = within(
      await main.findByRole("dialog", { name: "File uploaded" }),
    );
    await user.click(confirmation.getByRole("button", { name: "Done" }));
    const ownedFiles = within(main.getByRole("region", { name: "My files" }));
    expect(await ownedFiles.findByText(uploaded.originalName)).toBeTruthy();
    await user.click(navigation.getByRole("link", { name: "All Files" }));
    expect(main.getByText(uploaded.originalName)).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/shared-with-me",
      "/files",
    ]);
  });

  it("keeps cached rows visible while refreshing an older read in the background", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const updated = Promise.withResolvers();
    const readFiles = vi
      .fn()
      .mockResolvedValueOnce({ data: { files: [file] } })
      .mockReturnValueOnce(updated.promise);
    api.get.mockImplementation((path) =>
      path === "/files"
        ? readFiles()
        : Promise.resolve({ data: { files: [] } }),
    );
    const user = userEvent.setup();
    const main = openPage("/home");
    const navigation = within(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    );
    expect(await main.findByText(file.originalName)).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Settings" }));
    clock.mockReturnValue(61_001);
    await user.click(navigation.getByRole("link", { name: "All Files" }));
    const ownedFiles = within(main.getByRole("region", { name: "My files" }));
    expect(ownedFiles.getByText(file.originalName)).toBeTruthy();
    expect(ownedFiles.queryByRole("status")).toBeNull();
    expect(readFiles).toHaveBeenCalledTimes(2);
    await act(async () => updated.resolve({ data: { files: [] } }));
    expect(
      await ownedFiles.findByText("Your uploaded files will appear here."),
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
    const notice = within(
      await screen.findByRole("dialog", { name: "Confirmation" }),
    );
    expect(notice.getByRole("status").textContent).toBe(
      "File integrity verified.",
    );
    expect(list.queryByText("File integrity verified.")).toBeNull();
    await user.click(notice.getByRole("button", { name: "OK" }));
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
    api.get.mockReturnValueOnce(
      new Promise((resolve) => {
        finishList = resolve;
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
    const actions = await list.findByRole("group", { name: "File actions" });
    const group = within(actions);
    expect(
      Array.from(actions.querySelectorAll("a, button"), (element) =>
        element.getAttribute("aria-label"),
      ),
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

    const preview = group.getByRole("link", { name: "Preview file" });
    expect(preview.getAttribute("href")).toBe("/files/file-id/preview");
    expect(preview.getAttribute("target")).toBe("_blank");
    expect(api.get.mock.calls.map(([path]) => path)).toEqual(["/files"]);

    await user.click(group.getByRole("button", { name: "Copy SHA-256" }));
    expect(clipboard).toHaveBeenCalledWith(file.sha256);
    expect(screen.getByRole("status").textContent).toBe("File hash copied.");
    expect(list.queryByText("File hash copied.")).toBeNull();
    expect(list.queryByText(file.sha256)).toBeNull();
  });

  it.each([
    [404, "This item is unavailable or you no longer have access."],
    [500, "Couldn’t open access settings. Try again in a moment."],
  ])(
    "keeps access controls hidden when the ownership check returns %s",
    async (status, message) => {
      const check = Promise.withResolvers();
      const readFile = vi
        .fn()
        .mockReturnValueOnce(check.promise)
        .mockResolvedValue({ data: { file, permission: "owner" } });
      api.get.mockImplementation(async (path) => {
        if (path === "/files/file-id") return readFile();
        return {
          data: path.endsWith("/shares") ? { shares: [] } : { links: [] },
        };
      });
      const user = userEvent.setup();
      const main = openPage("/files/file-id/access");
      expect(main.getByRole("heading", { name: "Manage access" })).toBeTruthy();
      expect(main.queryByRole("button", { name: "New access" })).toBeNull();
      await act(async () => check.reject({ response: { status } }));
      const information = within(
        await screen.findByRole("dialog", { name: "Information" }),
      );
      expect(information.getByText(message)).toBeTruthy();
      expect(main.queryByRole("button", { name: "New access" })).toBeNull();
      expect(api.get.mock.calls.map(([path]) => path)).toEqual([
        "/files/file-id",
      ]);

      await user.click(information.getByRole("button", { name: "OK" }));
      await user.click(main.getByRole("button", { name: "Try again" }));
      expect(
        await main.findByRole("button", { name: "Current access" }),
      ).toBeTruthy();
      expect(readFile).toHaveBeenCalledTimes(2);
      expect(screen.queryByText(message)).toBeNull();
    },
  );

  it("does not load owner settings for a recipient on the file access page", async () => {
    api.get.mockResolvedValueOnce({ data: { file, permission: "download" } });
    const main = openPage("/files/file-id/access");
    expect(
      await main.findByText("You can manage access for files you own."),
    ).toBeTruthy();
    expect(main.queryByRole("button", { name: "New access" })).toBeNull();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files/file-id",
    ]);
  });

  it("returns to All Files if the file becomes unavailable during a grant", async () => {
    api.get.mockImplementation(async (path) => ({
      data: {
        "/files": { files: [file] },
        "/files/shared-with-me": { files: [] },
        "/files/file-id": { file, permission: "owner" },
        "/files/file-id/shares": { shares: [] },
        "/files/file-id/links": { links: [] },
      }[path],
    }));
    api.post.mockRejectedValueOnce({ response: { status: 404 } });
    const user = userEvent.setup();
    const main = openPage("/home");
    await user.click(await main.findByRole("link", { name: "Manage access" }));
    await user.click(await main.findByRole("button", { name: "New access" }));
    await user.type(
      await main.findByRole("textbox", { name: "Recipient email" }),
      "recipient@example.com",
    );
    await user.click(main.getByRole("button", { name: "Grant access" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "This item is unavailable or you no longer have access.",
    );
    expect(
      await main.findByRole("heading", { name: "All Files", level: 1 }),
    ).toBeTruthy();
  });

  it("grants access by email and lets the owner update or revoke it", async () => {
    let shares = [];
    api.get.mockImplementation(async (path) => ({
      data: {
        "/files": { files: [file] },
        "/files/shared-with-me": { files: [] },
        "/files/file-id": { file, permission: "owner" },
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
    await user.click(await main.findByRole("link", { name: "Manage access" }));
    const access = within(
      await main.findByRole("region", { name: "Manage access" }),
    );
    expect(await access.findByText(file.originalName)).toBeTruthy();
    const breadcrumb = within(
      main.getByRole("navigation", { name: "Breadcrumb" }),
    );
    expect(
      breadcrumb.getAllByRole("link").map((item) => item.textContent),
    ).toEqual(["Home", "All Files"]);
    const summary = within(access.getByLabelText("File access summary"));
    expect(summary.getByText("TXT")).toBeTruthy();
    expect(summary.getByText("24 B")).toBeTruthy();
    const current = access.getByRole("button", { name: "Current access" });
    const newAccess = access.getByRole("button", { name: "New access" });
    expect(current.getAttribute("aria-pressed")).toBe("true");
    expect(
      await access.findByText("No recipient access has been recorded."),
    ).toBeTruthy();
    expect(access.queryByRole("button", { name: "Grant access" })).toBeNull();

    await user.click(newAccess);
    expect(newAccess.getAttribute("aria-pressed")).toBe("true");
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/shared-with-me",
      "/files/file-id",
      "/files/file-id/shares",
      "/files/file-id/links",
    ]);
    const people = within(
      access.getByRole("region", { name: "Add a recipient" }),
    );

    const email = "recipient@example.com";
    const expiry = people.getByLabelText("Expires at (optional)");
    const grant = people.getByRole("button", { name: "Grant access" });
    await user.type(people.getByLabelText("Recipient email"), email);
    fireEvent.change(expiry, { target: { value: "2010-01-01T12:00" } });
    await user.click(grant);
    expect(screen.getByRole("alert").textContent).toBe(
      "Choose an expiry in the future or leave it blank.",
    );
    expect(api.post).not.toHaveBeenCalled();
    const information = within(
      screen.getByRole("dialog", { name: "Information" }),
    );
    await user.click(information.getByRole("button", { name: "OK" }));

    const localExpiry = "2037-02-19T11:30";
    fireEvent.change(expiry, { target: { value: localExpiry } });
    await user.click(grant);
    expect(api.post).toHaveBeenCalledWith("/files/file-id/shares", {
      email,
      permission: "view",
      expiresAt: new Date(localExpiry).toISOString(),
    });
    const granted = within(
      screen.getByRole("dialog", { name: "Confirmation" }),
    );
    expect(granted.getByText(confirmation)).toBeTruthy();
    expect(access.queryByRole("button", { name: "Save changes" })).toBeNull();
    await user.click(granted.getByRole("button", { name: "OK" }));
    await user.click(current);
    expect(access.queryByRole("button", { name: "Grant access" })).toBeNull();

    const recipients = within(
      access.getByRole("region", { name: "Recipients" }),
    );
    const row = within((await recipients.findByText(email)).closest("li"));
    expect(row.getByText("Active")).toBeTruthy();
    expect(
      within(summary.getByText("Active recipients").parentElement).getByText(
        "1",
      ),
    ).toBeTruthy();
    expect(row.getByText("View only")).toBeTruthy();
    expect(row.queryByLabelText("Permission")).toBeNull();
    const edit = row.getByRole("button", { name: "Edit access" });
    expect(edit.getAttribute("aria-haspopup")).toBe("dialog");
    await user.click(edit);
    const editDialog = () =>
      within(screen.getByRole("dialog", { name: "Edit access" }));
    expect(editDialog().getByLabelText("Expires at (optional)").value).toBe(
      localExpiry,
    );
    await user.selectOptions(
      editDialog().getByLabelText("Permission"),
      "download",
    );
    await user.click(editDialog().getByRole("button", { name: "Cancel" }));
    expect(api.patch).not.toHaveBeenCalled();
    expect(row.getByText("View only")).toBeTruthy();

    await user.click(edit);
    await user.selectOptions(
      editDialog().getByLabelText("Permission"),
      "download",
    );
    fireEvent.change(editDialog().getByLabelText("Expires at (optional)"), {
      target: { value: "" },
    });
    await user.click(
      editDialog().getByRole("button", { name: "Save changes" }),
    );
    expect(api.patch).toHaveBeenCalledWith("/shares/share-id", {
      permission: "download",
      expiresAt: null,
    });
    const saved = within(
      await screen.findByRole("dialog", { name: "Confirmation" }),
    );
    expect(saved.getByText("Access settings saved.")).toBeTruthy();
    await user.click(saved.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog", { name: "Edit access" })).toBeNull();
    expect(row.getByText("View and download")).toBeTruthy();
    expect(row.getByText("No expiry")).toBeTruthy();

    await user.click(row.getByRole("button", { name: "Revoke access" }));
    expect(api.delete).toHaveBeenCalledWith("/shares/share-id");
    expect(await row.findByText("Revoked")).toBeTruthy();
    expect(row.queryByRole("button", { name: "Edit access" })).toBeNull();
    expect(row.queryByRole("button", { name: "Revoke access" })).toBeNull();
    const revoked = within(
      screen.getByRole("dialog", { name: "Confirmation" }),
    );
    expect(revoked.getByText("Access revoked.")).toBeTruthy();
    await user.click(revoked.getByRole("button", { name: "OK" }));
    expect(
      within(summary.getByText("Active recipients").parentElement).getByText(
        "0",
      ),
    ).toBeTruthy();
    await user.click(breadcrumb.getByRole("link", { name: "All Files" }));
    expect(
      main.getByRole("heading", { name: "All Files", level: 1 }),
    ).toBeTruthy();
  });

  it("manages share links and reports recorded link activity", async () => {
    const responses = {
      "/files": { files: [file] },
      "/files/file-id": { file, permission: "owner" },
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
    await user.click(await main.findByRole("link", { name: "Manage access" }));
    const access = within(
      await main.findByRole("region", { name: "Manage access" }),
    );
    const links = within(
      await access.findByRole("region", { name: "Share links" }),
    );
    await links.findByRole("button", { name: "Revoke access" });
    const summary = within(access.getByLabelText("File access summary"));
    expect(
      within(summary.getByText("Link accesses").parentElement).getByText("3"),
    ).toBeTruthy();
    expect(links.queryByRole("button", { name: "Create link" })).toBeNull();
    await user.click(access.getByRole("button", { name: "New access" }));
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
    const copied = within(screen.getByRole("dialog", { name: "Confirmation" }));
    expect(copied.getByText("Copied.")).toBeTruthy();
    expect(links.queryByText("Copied.")).toBeNull();
    await user.click(copied.getByRole("button", { name: "OK" }));
    await user.click(access.getByRole("button", { name: "Current access" }));
    await user.click(
      await links.findByRole("button", { name: "Revoke access" }),
    );
    expect(api.delete).toHaveBeenCalledWith("/links/link-id");
    await user.click(access.getByRole("button", { name: "New access" }));
    expect(links.queryByText(url)).toBeNull();
  });

  it.each(["/share/token", "/s/token"])(
    "opens a view-only preview tab from %s without sign-in",
    async (path) => {
      api.get.mockResolvedValueOnce({
        data: { file, link: { ...link, permission: "view" } },
      });
      const main = openPage(path, null);
      expect(await main.findByText(file.originalName)).toBeTruthy();
      expect(main.getByText("View only")).toBeTruthy();
      expect(
        main.getByText("The sender has allowed you to preview this file."),
      ).toBeTruthy();
      expect(main.queryByRole("button", { name: "Download" })).toBeNull();
      const preview = main.getByRole("link", { name: "Preview file" });
      expect(preview.getAttribute("href")).toBe("/share/token/preview");
      expect(preview.getAttribute("target")).toBe("_blank");
      expect(preview.relList.contains("noreferrer")).toBe(true);
      expect(api.get).toHaveBeenCalledOnce();
    },
  );

  it.each([
    ["/share/token/preview", "/public/links/token", null],
    ["/files/file-id/preview", "/files/file-id", account],
  ])(
    "fetches verified Office bytes in the preview tab at %s",
    async (route, path, currentUser) => {
      const response = Promise.withResolvers();
      const workbook = {
        ...file,
        originalName: "Report.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
      api.get
        .mockResolvedValueOnce({ data: { file: workbook } })
        .mockReturnValueOnce(response.promise);
      const main = openPage(route, currentUser);
      expect(await main.findByText(workbook.originalName)).toBeTruthy();
      expect(main.getByRole("status")).toBeTruthy();
      expect(api.get).toHaveBeenLastCalledWith(
        `${path}/preview`,
        expect.objectContaining({
          responseType: "blob",
          withCredentials: Boolean(currentUser),
        }),
      );
      const blob = new Blob(["example"], { type: workbook.mimeType });
      await act(async () => response.resolve({ data: blob }));
      expect(await main.findByText(".xlsx preview · 7 bytes")).toBeTruthy();
      expect(main.queryByRole("button", { name: "Download" })).toBeNull();
    },
  );

  it("keeps expired links out of the viewer and offers a retry in the preview tab", async () => {
    api.get
      .mockResolvedValueOnce({ data: { file } })
      .mockRejectedValueOnce({ response: { status: 404 } });
    const main = openPage("/share/token/preview", null);
    expect(await main.findByText(/Ask the sender for a new link/)).toBeTruthy();
    expect(main.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/public/links/token",
      "/public/links/token/preview",
    ]);
  });

  it("keeps the retry button visible and loading after a public link error", async () => {
    const retry = Promise.withResolvers();
    api.get
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockReturnValueOnce(retry.promise);
    const user = userEvent.setup();
    const main = openPage("/share/revoked", null);
    const dialog = within(
      await screen.findByRole("dialog", { name: "Link unavailable" }),
    );
    expect(dialog.getByRole("alert").textContent).toMatch(
      /Ask the sender for a new link/,
    );
    expect(
      main.getByRole("heading", { name: "Link unavailable" }),
    ).toBeTruthy();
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
    await user.click(screen.getByRole("button", { name: "OK" }));
    await user.click(main.getByRole("button", { name: "Try again" }));
    expect(
      await main.findByText("Your uploaded files will appear here."),
    ).toBeTruthy();
  });
});

describe("account API integration", () => {
  it("offers an inline retry when the session service stays offline", async () => {
    const nextSession = Promise.withResolvers();
    const refreshSession = vi.fn(() => nextSession.promise);
    useAuth.mockReturnValue({
      user: null,
      isPending: false,
      sessionError: true,
      refreshSession,
    });
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Login" })).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    const retry = screen.getByRole("button", { name: "Try again" });
    await user.click(retry);
    expect(retry.getAttribute("aria-busy")).toBe("true");
    await act(async () => nextSession.reject(new Error("Service offline")));
    expect(retry.hasAttribute("aria-busy")).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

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

  it("shows Profile totals and pages each recent list independently without another API read", async () => {
    const owned = [
      { ...file, id: "unshared", originalName: "Private.txt" },
      ...[1, 2, 3, 4].map((index) => ({
        ...file,
        id: `sent-${index}`,
        originalName: `Sent ${index}.txt`,
        lastSharedAt: `2026-12-0${index}T10:00:00.000Z`,
      })),
    ];
    const incoming = [5, 4, 3, 2, 1].map((index) => ({
      ...receivedFile,
      shareId: `gift-${index}`,
      originalName: `Received ${index}.txt`,
      sharedAt: `2026-12-0${index}T10:00:00.000Z`,
    }));
    api.get.mockImplementation(async (path) => ({
      data: { files: path === "/files" ? owned : incoming },
    }));
    authClient.listAccounts.mockResolvedValue({ data: [] });
    const user = userEvent.setup();
    const main = openPage("/profile");
    const overview = within(
      main.getByRole("region", { name: "Profile overview" }),
    );
    const uploaded = within(
      main.getByRole("region", { name: "Recently uploaded" }),
    );
    const privateFile = await uploaded.findByRole("link", {
      name: "Private.txt",
    });
    expect(privateFile.getAttribute("href")).toBe("/files/unshared/preview");
    expect(privateFile.getAttribute("target")).toBe("_blank");
    await user.click(uploaded.getByRole("button", { name: "Shared" }));
    const sent = within(main.getByRole("region", { name: "Recently shared" }));
    const received = within(
      main.getByRole("region", { name: "Recently received" }),
    );

    await sent.findByText("Sent 4.txt");
    expect(
      overview.getAllByRole("definition").map((stat) => stat.textContent),
    ).toEqual(["5", "4", "5"]);
    expect(sent.getAllByRole("listitem")).toHaveLength(3);
    expect(sent.getAllByRole("listitem")[0].textContent).toContain(
      "Sent 4.txt",
    );
    expect(sent.queryByText("Sent 1.txt")).toBeNull();
    expect(await received.findAllByRole("listitem")).toHaveLength(3);
    expect(received.queryByText("Received 1.txt")).toBeNull();

    const previousSent = sent.getByRole("button", { name: "Previous" });
    const nextSent = sent.getByRole("button", { name: "Next" });
    expect(previousSent.getAttribute("aria-disabled")).toBe("true");
    await user.click(nextSent);
    expect(sent.getByText("Page 2 / 2")).toBeTruthy();
    expect(sent.getByText("Sent 1.txt")).toBeTruthy();
    expect(sent.getAllByRole("listitem")).toHaveLength(1);
    expect(nextSent.getAttribute("aria-disabled")).toBe("true");
    expect(received.getByText("Page 1 / 2")).toBeTruthy();

    await user.click(received.getByRole("button", { name: "Next" }));
    expect(received.getByText("Received 1.txt")).toBeTruthy();
    expect(received.getAllByRole("listitem")).toHaveLength(2);
    await user.click(previousSent);
    expect(sent.getByText("Sent 4.txt")).toBeTruthy();
    expect(received.getByText("Page 2 / 2")).toBeTruthy();
    expect(api.get.mock.calls.map(([path]) => path)).toEqual([
      "/files",
      "/files/shared-with-me",
    ]);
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
      "/audit-logs/activity",
      expect.objectContaining({ params: { page: 1, limit: 10 } }),
    );
    const next = main.getByRole("button", { name: "Next" });
    await user.click(next);
    expect(next.getAttribute("aria-busy")).toBe("true");
    expect(main.getAllByText("File upload")).toHaveLength(10);
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith(
        "/audit-logs/activity",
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
      "/audit-logs/activity",
      expect.objectContaining({ params: { page: 3, limit: 10 } }),
    );
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await user.click(next);
    expect(api.get).toHaveBeenCalledTimes(3);
  });

  it("shows access grants, changes, revocations, and expiry in personal activity", async () => {
    const actions = [
      "SHARE_CREATE",
      "SHARE_UPDATE",
      "SHARE_REVOKE",
      "SHARE_EXPIRED",
      "LINK_EXPIRED",
    ];
    api.get.mockResolvedValueOnce({
      data: {
        logs: actions
          .map((action) => ({
            ...log,
            id: action,
            action,
            resourceType: action === "LINK_EXPIRED" ? "link" : "share",
            direction: action === "LINK_EXPIRED" ? "own" : "received",
            fileName: "Shared notes.txt",
            personName: action === "LINK_EXPIRED" ? null : "Maya Patel",
          }))
          .concat({
            ...log,
            id: "outgoing-revocation",
            action: "SHARE_REVOKE",
            resourceType: "share",
            direction: "own",
            fileName: "Sprint notes.pdf",
            personName: "Alex Chen",
          }),
        pagination: { page: 1, totalPages: 1 },
      },
    });
    const main = openPage("/activity");
    const table = within(await main.findByRole("table"));

    expect(table.getByText("File access granted to you")).toBeTruthy();
    expect(table.getByText("Your file access changed")).toBeTruthy();
    expect(table.getByText("Your file access was revoked")).toBeTruthy();
    expect(table.getByText("Your file access expired")).toBeTruthy();
    expect(table.getByText("Share link expired")).toBeTruthy();
    expect(table.getAllByText("Shared notes.txt")).toHaveLength(5);
    expect(table.getAllByText("From Maya Patel")).toHaveLength(4);
    const outgoing = within(table.getByText("Access revoked").closest("tr"));
    expect(outgoing.getByText("Sprint notes.pdf")).toBeTruthy();
    expect(outgoing.getByText("To Alex Chen")).toBeTruthy();
    expect(table.getAllByText("Expired")).toHaveLength(2);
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
          {
            ...log,
            createdAt,
            resourceId: "private-file-id",
            fileName: "Quarterly report.pdf",
          },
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
    expect(row.getByText("Quarterly report.pdf")).toBeTruthy();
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
