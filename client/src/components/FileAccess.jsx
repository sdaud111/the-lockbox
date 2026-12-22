import { useEffect, useId, useRef, useState } from "react";
import {
  FiActivity,
  FiEdit2,
  FiFileText,
  FiHardDrive,
  FiSlash,
  FiUserMinus,
  FiUsers,
} from "react-icons/fi";
import api from "../../lib/axios";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useErrorNotice, useSuccessNotice } from "../context/useNotice";
import { useApiAction, useApiQuery } from "../hooks/useApi";
import {
  formatDate,
  formatFileSize,
  toDateTimeInput,
} from "../utils/transfers";
import Button from "./Button";
import CopyButton from "./CopyButton";
import FileRow from "./FileRow";
import IconAction from "./IconAction";
import Loader from "./Loader";
import QueryNotice from "./QueryNotice";

const {
  files: copy,
  apiErrors,
  workspace: { details },
} = siteContent;

// Shows the status reported by the share timestamps.
function accessStatus(record) {
  if (record.revokedAt) return copy.revoked;
  if (record.expiresAt && Date.parse(record.expiresAt) <= Date.now())
    return copy.expired;
  return copy.active;
}

// Shows the same active, expired, and revoked states for recipients and links.
function AccessBadge({ record }) {
  const status = accessStatus(record);
  return (
    <span
      className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold ${status === copy.active ? "bg-accent/10 text-accent" : "bg-field text-muted"}`}
    >
      {status}
    </span>
  );
}

// Summarizes recipient grants, recorded link activity, and file metadata.
function FileAccessSummary({ file, shares, links }) {
  const suffix = file.originalName.lastIndexOf(".");
  const type =
    suffix > 0
      ? file.originalName.slice(suffix + 1).toUpperCase()
      : file.mimeType;
  const recipients = shares?.filter(
    (share) => accessStatus(share) === copy.active,
  ).length;
  const accesses = links?.reduce(
    (total, link) => total + (link.accessCount ?? 0),
    0,
  );
  const items = [
    {
      label: copy.activeRecipients,
      value: recipients?.toLocaleString(),
      icon: FiUsers,
    },
    {
      label: copy.accessCount,
      value: accesses?.toLocaleString(),
      icon: FiActivity,
      detail: copy.linkAccessDetail,
    },
    { label: copy.fileType, value: type, icon: FiFileText },
    {
      label: copy.fileSize,
      value: formatFileSize(file.sizeBytes),
      icon: FiHardDrive,
    },
  ];

  return (
    <dl
      aria-label={copy.accessSummary}
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
    >
      {items.map(({ label, value, icon: Icon, detail }) => (
        <div
          key={label}
          className="grid min-w-0 content-start gap-2 rounded-2xl border border-accent/20 bg-panel/85 p-4 sm:p-5"
        >
          <dt className="order-2 text-sm font-semibold text-foreground">
            {label}
          </dt>
          <dd className="order-1 flex min-w-0 items-start justify-between gap-2">
            <span className="text-2xl leading-none font-semibold tracking-tight text-accent wrap-anywhere sm:text-3xl">
              {value ?? details.emptyMetadata}
            </span>
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent sm:size-9">
              <Icon aria-hidden="true" />
            </span>
          </dd>
          {detail && (
            <dd className="order-3 text-xs leading-relaxed text-muted">
              {detail}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

// Converts an optional local expiry to an API timestamp.
function parseExpiry(value) {
  if (!value) return null;
  const date = new Date(value);
  return date.getTime() > Date.now() ? date.toISOString() : undefined;
}

// Returns to All Files if a file-level mutation no longer has access.
async function createAccess(path, body, onUnavailable) {
  try {
    return await api.post(path, body);
  } catch (failure) {
    const status = failure?.response?.status;
    if (status !== 403 && status !== 404) throw failure;
    onUnavailable();
    return null;
  }
}

// Shares the same permission values as the upload controls.
function PermissionSelect({ permission = "view" }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {details.permissions}
      <select
        name="permission"
        defaultValue={permission}
        className="workspace-input"
      >
        {details.permissionOptions.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

// Edits a recipient's saved permission and expiry in a centered dialog.
function EditRecipient({ share, disabled, loading, onSave, onClose }) {
  const dialog = useRef(null);
  const heading = useId();
  const description = useId();
  const showError = useErrorNotice();
  const initialExpiry = toDateTimeInput(share.expiresAt);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  // Only sends expiry when it changed, including explicit removal.
  function submit(event) {
    event.preventDefault();
    const { permission, expiry } = event.currentTarget.elements;
    const body = { permission: permission.value };
    if (expiry.value !== initialExpiry) {
      const expiresAt = parseExpiry(expiry.value);
      if (expiresAt === undefined) {
        showError(copy.invalidExpiry);
        return;
      }
      body.expiresAt = expiresAt;
    }
    onSave(body, () => dialog.current?.close());
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      aria-describedby={description}
      onClose={onClose}
      onCancel={(event) => {
        if (loading) event.preventDefault();
      }}
      className="workspace-dialog h-fit max-w-lg"
    >
      <div className="grid gap-4">
        <div>
          <h2 id={heading} className="type-card-title text-accent">
            {copy.editAccess}
          </h2>
          <p id={description} className="mt-1 text-sm text-muted wrap-anywhere">
            {share.recipient.email}
          </p>
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <fieldset disabled={disabled} className="grid gap-3">
            <PermissionSelect permission={share.permission} />
            <label className="grid gap-1.5 text-sm font-semibold">
              {copy.optionalExpiry}
              <input
                name="expiry"
                type="datetime-local"
                className="workspace-input"
                defaultValue={initialExpiry}
              />
            </label>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              compact
              variant="plain"
              disabled={loading}
              onClick={() => dialog.current.close()}
            >
              {copy.cancel}
            </Button>
            <Button compact type="submit" loading={loading} disabled={disabled}>
              {copy.update}
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

// Updates or revokes one recipient's access without expanding the list row.
function RecipientAccess({ share, onUpdate, disabled, pending, run }) {
  const [editing, setEditing] = useState(false);
  const showSuccess = useSuccessNotice();
  const saveAction = `save-${share.id}`;
  const revokeAction = `revoke-${share.id}`;
  const permission = details.permissionOptions.find(
    ({ value }) => value === share.permission,
  )?.label;

  // Saves the new settings before closing the editor.
  function save(body, close) {
    void run(
      async () => {
        await api.patch(`/shares/${share.id}`, body);
        close();
        showSuccess(copy.accessUpdated);
        onUpdate();
      },
      { id: saveAction, audit: true },
    );
  }

  // Revokes access while retaining its history in the list.
  function revoke() {
    void run(
      async () => {
        await api.delete(`/shares/${share.id}`);
        showSuccess(copy.accessRevoked);
        onUpdate();
      },
      { id: revokeAction, audit: true },
    );
  }

  return (
    <li className="workspace-list-item">
      <FileRow
        actionLabel={copy.accessActions}
        summary={
          <div className="grid min-w-0 gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <p
                className="max-w-full truncate font-semibold text-accent"
                title={share.recipient.name || share.recipient.email}
              >
                {share.recipient.name || share.recipient.email}
              </p>
              <AccessBadge record={share} />
            </div>
            <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              {share.recipient.name && (
                <span className="wrap-anywhere">{share.recipient.email}</span>
              )}
              <span>{permission}</span>
              <span>
                {share.expiresAt ? (
                  <>
                    {copy.expiresAt}{" "}
                    <time dateTime={share.expiresAt}>
                      {formatDate(share.expiresAt)}
                    </time>
                  </>
                ) : (
                  details.noExpiry
                )}
              </span>
            </div>
          </div>
        }
      >
        {!share.revokedAt && (
          <>
            <IconAction
              label={copy.editAccess}
              icon={FiEdit2}
              hasPopup="dialog"
              disabled={disabled}
              leading
              onClick={() => setEditing(true)}
            />
            <IconAction
              label={copy.revoke}
              icon={FiUserMinus}
              disabled={disabled}
              loading={pending === revokeAction}
              onClick={revoke}
            />
          </>
        )}
      </FileRow>
      {editing && !share.revokedAt && (
        <EditRecipient
          share={share}
          disabled={disabled}
          loading={pending === saveAction}
          onSave={save}
          onClose={() => setEditing(false)}
        />
      )}
    </li>
  );
}

// Manages registered recipients for an owned file.
function PeopleAccess({ path, query, onUnavailable, newAccess }) {
  const heading = useId();
  const shares = query.data?.shares;
  const { pending, busy, run } = useApiAction();
  const disabled =
    busy || query.loading || query.refreshing || Boolean(query.error);
  const showError = useErrorNotice();
  const showSuccess = useSuccessNotice();
  const invalidate = useInvalidateApiReads();

  // Updates the access list and the profile's outgoing sharing summary.
  function refreshShares() {
    query.refresh();
    invalidate?.(["/files"]);
  }

  // Submits the share and uses the server's account-neutral confirmation.
  function grant(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { email, permission, expiry } = form.elements;
    const expiresAt = parseExpiry(expiry.value);
    if (expiresAt === undefined) {
      showError(copy.invalidExpiry);
      return;
    }
    const body = {
      email: email.value.trim(),
      permission: permission.value,
      expiresAt,
    };
    void run(
      async () => {
        const response = await createAccess(
          `${path}/shares`,
          body,
          onUnavailable,
        );
        if (!response) return;
        const { data } = response;
        if (data.message) showSuccess(data.message);
        form.reset();
        refreshShares();
      },
      { id: "grant", audit: true },
    );
  }

  return (
    <section
      aria-labelledby={heading}
      className="workspace-panel grid content-start gap-4"
    >
      <div className="flex items-center gap-2.5">
        <h3 id={heading} className="type-card-title text-accent">
          {newAccess ? copy.addRecipient : copy.existingPeople}
        </h3>
        {query.loading && !query.retrying && <Loader label={copy.loading} />}
      </div>
      <form hidden={!newAccess || !shares} onSubmit={grant}>
        <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              {details.recipient}
              <input
                type="email"
                name="email"
                placeholder={details.recipientPlaceholder}
                aria-describedby={`${heading}-email-hint`}
                required
                className="workspace-input"
              />
            </label>
            <p id={`${heading}-email-hint`} className="text-sm text-muted">
              {copy.peopleHint}
            </p>
          </div>
          <PermissionSelect />
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.optionalExpiry}
            <input
              name="expiry"
              type="datetime-local"
              className="workspace-input"
            />
          </label>
          <div className="sm:col-span-2">
            <Button compact type="submit" loading={pending === "grant"}>
              {copy.grant}
            </Button>
          </div>
        </fieldset>
      </form>
      <QueryNotice query={query} showLoading={false} />
      <div hidden={newAccess}>
        {shares?.length === 0 && (
          <p className="text-sm text-muted">{copy.noShares}</p>
        )}
        {shares?.length > 0 && (
          <ul className="workspace-list">
            {shares.map((share) => (
              <RecipientAccess
                key={share.id}
                share={share}
                onUpdate={refreshShares}
                disabled={disabled}
                run={run}
                pending={pending}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// Keeps a newly issued link in the current UI only.
export function LinkReceipt({ url, withinDialog = false }) {
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">{copy.linkWarning}</p>
      <p className="select-all font-mono text-sm wrap-anywhere">{url}</p>
      <CopyButton key={url} value={url} withinDialog={withinDialog}>
        {copy.copyLink}
      </CopyButton>
    </div>
  );
}

// Lists, creates, and revokes expiring links for the selected file.
function LinkAccess({ path, query, onUnavailable, newAccess }) {
  const heading = useId();
  const links = query.data?.links;
  const { pending, busy, run } = useApiAction();
  const disabled =
    busy || query.loading || query.refreshing || Boolean(query.error);
  const [created, setCreated] = useState(null);
  const invalidate = useInvalidateApiReads();

  // Updates the link list and the profile's outgoing sharing summary.
  function refreshLinks() {
    query.refresh();
    invalidate?.(["/files"]);
  }

  // Stores only the newly returned URL in transient component state.
  function create(event) {
    event.preventDefault();
    const { permission, expiry } = event.currentTarget.elements;
    const body = { permission: permission.value, expiresIn: expiry.value };
    void run(
      async () => {
        const response = await createAccess(
          `${path}/links`,
          body,
          onUnavailable,
        );
        if (!response) return;
        const { data } = response;
        setCreated({ id: data.link.id, url: data.shareUrl });
        refreshLinks();
      },
      { id: "create", audit: true },
    );
  }

  // Removes the link's access and clears a matching one-time receipt.
  function revoke(id) {
    void run(
      async () => {
        await api.delete(`/links/${id}`);
        setCreated((previous) => (previous?.id === id ? null : previous));
        refreshLinks();
      },
      { id: `revoke-${id}`, audit: true },
    );
  }

  return (
    <section
      aria-labelledby={heading}
      className="workspace-panel grid content-start gap-4"
    >
      <div className="flex items-center gap-2.5">
        <h3 id={heading} className="type-card-title text-accent">
          {copy.links}
        </h3>
        {query.loading && !query.retrying && <Loader label={copy.loading} />}
      </div>
      <form hidden={!newAccess || !links} onSubmit={create}>
        <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
          <PermissionSelect />
          <label className="grid gap-1.5 text-sm font-semibold">
            {details.expiry}
            <select
              name="expiry"
              defaultValue="24h"
              className="workspace-input"
            >
              {details.expiryOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Button compact type="submit" loading={pending === "create"}>
              {copy.create}
            </Button>
          </div>
        </fieldset>
      </form>
      {created && newAccess && <LinkReceipt url={created.url} />}
      <QueryNotice query={query} showLoading={false} />
      {links?.length === 0 && !newAccess && (
        <p className="text-sm text-muted">{copy.noLinks}</p>
      )}
      <div hidden={newAccess}>
        {links?.length > 0 && (
          <ul className="workspace-list">
            {links.map((link) => (
              <li key={link.id} className="workspace-list-item">
                <FileRow
                  actionLabel={copy.accessActions}
                  summary={
                    <div className="grid min-w-0 gap-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="font-semibold text-accent">
                          {
                            details.permissionOptions.find(
                              ({ value }) => value === link.permission,
                            )?.label
                          }
                        </p>
                        <AccessBadge record={link} />
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                        <span>
                          {copy.expiresAt}{" "}
                          <time dateTime={link.expiresAt}>
                            {formatDate(link.expiresAt)}
                          </time>
                        </span>
                        <span>
                          {copy.accessCount} {link.accessCount}
                        </span>
                      </div>
                    </div>
                  }
                >
                  {!link.revokedAt && (
                    <IconAction
                      label={copy.revoke}
                      icon={FiSlash}
                      disabled={disabled}
                      loading={pending === `revoke-${link.id}`}
                      onClick={() => revoke(link.id)}
                      leading
                    />
                  )}
                </FileRow>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// Displays access metrics and editing controls for an owned file.
export default function FileAccess({ path, file, onUnavailable }) {
  const shareQuery = useApiQuery(`${path}/shares`, {
    fallback: apiErrors.accessLoad,
  });
  const linkQuery = useApiQuery(`${path}/links`, {
    fallback: apiErrors.accessLoad,
  });
  const [newAccess, setNewAccess] = useState(false);

  return (
    <>
      <FileAccessSummary
        file={file}
        shares={shareQuery.data?.shares}
        links={linkQuery.data?.links}
      />
      <div
        role="group"
        aria-label={copy.manage}
        className="flex flex-wrap gap-2"
      >
        <Button
          compact
          pressed={!newAccess}
          variant={newAccess ? "plain" : "solid"}
          onClick={() => setNewAccess(false)}
        >
          {copy.currentAccess}
        </Button>
        <Button
          compact
          pressed={newAccess}
          variant={newAccess ? "solid" : "plain"}
          onClick={() => setNewAccess(true)}
        >
          {copy.newAccess}
        </Button>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <PeopleAccess
          path={path}
          query={shareQuery}
          onUnavailable={onUnavailable}
          newAccess={newAccess}
        />
        <LinkAccess
          path={path}
          query={linkQuery}
          onUnavailable={onUnavailable}
          newAccess={newAccess}
        />
      </div>
    </>
  );
}
