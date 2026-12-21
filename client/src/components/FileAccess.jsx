import { useEffect, useId, useState } from "react";
import { FiUsers } from "react-icons/fi";
import api from "../../lib/axios";
import { siteContent } from "../config/siteContent";
import { useErrorNotice, useSuccessNotice } from "../context/useNotice";
import { useApiAction, useApiQuery } from "../hooks/useApi";
import { formatDate, toDateTimeInput } from "../utils/transfers";
import Button from "./Button";
import CopyButton from "./CopyButton";
import Loader from "./Loader";
import Notices from "./Notices";
import QueryNotice from "./QueryNotice";

const {
  files: copy,
  workspace: { details },
} = siteContent;

// Shows the status reported by the share timestamps.
function accessStatus(record) {
  if (record.revokedAt) return copy.revoked;
  if (record.expiresAt && Date.parse(record.expiresAt) <= Date.now())
    return copy.expired;
  return copy.active;
}

// Converts an optional local expiry to an API timestamp.
function parseExpiry(value) {
  if (!value) return null;
  const date = new Date(value);
  return date.getTime() > Date.now() ? date.toISOString() : undefined;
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

// Updates or revokes one recipient's access.
function RecipientAccess({ share, onUpdate, disabled, pending, run }) {
  const showError = useErrorNotice();
  const showSuccess = useSuccessNotice();
  const initialExpiry = toDateTimeInput(share.expiresAt);
  const saveAction = `save-${share.id}`;
  const revokeAction = `revoke-${share.id}`;

  // Only sends expiry when it changed, including explicit removal.
  function save(event) {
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
    void run(
      async () => {
        await api.patch(`/shares/${share.id}`, body);
        showSuccess(copy.accessUpdated);
        onUpdate();
      },
      { id: saveAction },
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
      { id: revokeAction },
    );
  }

  return (
    <li className="grid gap-2 border-t border-foreground/10 pt-3">
      <div className="flex flex-wrap justify-between gap-2">
        <p className="font-medium wrap-anywhere">{share.recipient.email}</p>
        <p className="text-sm text-muted">{accessStatus(share)}</p>
      </div>
      {share.revokedAt ? (
        <p className="text-sm text-muted">
          {
            details.permissionOptions.find(
              ({ value }) => value === share.permission,
            )?.label
          }
        </p>
      ) : (
        <form key={`${share.permission}:${share.expiresAt}`} onSubmit={save}>
          <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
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
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button
                compact
                type="submit"
                variant="plain"
                loading={pending === saveAction}
              >
                {copy.update}
              </Button>
              <Button
                compact
                variant="plain"
                onClick={revoke}
                loading={pending === revokeAction}
              >
                {copy.revoke}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
    </li>
  );
}

// Manages registered recipients for an owned file.
function PeopleAccess({ path }) {
  const heading = useId();
  const query = useApiQuery(`${path}/shares`);
  const shares = (query.data ?? query.previousData)?.shares;
  const { pending, busy, run } = useApiAction();
  const disabled = busy || query.loading;
  const showError = useErrorNotice();
  const showSuccess = useSuccessNotice();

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
        const { data } = await api.post(`${path}/shares`, body);
        if (data.message) showSuccess(data.message);
        form.reset();
        query.refresh();
      },
      { id: "grant" },
    );
  }

  return (
    <section
      aria-labelledby={heading}
      className="grid min-w-0 content-start gap-4"
    >
      <div className="flex items-center gap-2.5">
        <h3 id={heading} className="type-card-title text-accent">
          {copy.people}
        </h3>
        {query.loading && !query.retrying && <Loader label={copy.loading} />}
      </div>
      <form onSubmit={grant}>
        <fieldset disabled={disabled} className="grid gap-3">
          <div className="grid gap-1.5">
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
          <div>
            <Button compact type="submit" loading={pending === "grant"}>
              {copy.grant}
            </Button>
          </div>
        </fieldset>
      </form>
      <QueryNotice query={query} showLoading={false} />
      {shares?.length === 0 && (
        <p className="text-sm text-muted">{copy.noShares}</p>
      )}
      {shares?.length > 0 && (
        <h4 className="font-semibold text-muted">{copy.existingPeople}</h4>
      )}
      <ul className="grid gap-4">
        {shares?.map((share) => (
          <RecipientAccess
            key={share.id}
            share={share}
            onUpdate={query.refresh}
            disabled={disabled}
            run={run}
            pending={pending}
          />
        ))}
      </ul>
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
function LinkAccess({ path }) {
  const heading = useId();
  const query = useApiQuery(`${path}/links`);
  const links = (query.data ?? query.previousData)?.links;
  const { pending, busy, run } = useApiAction();
  const disabled = busy || query.loading;
  const [created, setCreated] = useState(null);

  // Stores only the newly returned URL in transient component state.
  function create(event) {
    event.preventDefault();
    const { permission, expiry } = event.currentTarget.elements;
    const body = { permission: permission.value, expiresIn: expiry.value };
    void run(
      async () => {
        const { data } = await api.post(`${path}/links`, body);
        setCreated({ id: data.link.id, url: data.shareUrl });
        query.refresh();
      },
      { id: "create" },
    );
  }

  // Removes the link's access and clears a matching one-time receipt.
  function revoke(id) {
    void run(
      async () => {
        await api.delete(`/links/${id}`);
        setCreated((previous) => (previous?.id === id ? null : previous));
        query.refresh();
      },
      { id: `revoke-${id}` },
    );
  }

  return (
    <section
      aria-labelledby={heading}
      className="grid min-w-0 content-start gap-4"
    >
      <div className="flex items-center gap-2.5">
        <h3 id={heading} className="type-card-title text-accent">
          {copy.links}
        </h3>
        {query.loading && !query.retrying && <Loader label={copy.loading} />}
      </div>
      <form onSubmit={create}>
        <fieldset disabled={disabled} className="grid gap-3">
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
          <div>
            <Button compact type="submit" loading={pending === "create"}>
              {copy.create}
            </Button>
          </div>
        </fieldset>
      </form>
      {created && <LinkReceipt url={created.url} />}
      <QueryNotice query={query} showLoading={false} />
      {links?.length === 0 && (
        <p className="text-sm text-muted">{copy.noLinks}</p>
      )}
      <ul className="grid gap-4">
        {links?.map((link) => (
          <li
            key={link.id}
            className="grid gap-2 border-t border-foreground/10 pt-3 text-sm"
          >
            <p className="font-medium">
              {
                details.permissionOptions.find(
                  ({ value }) => value === link.permission,
                )?.label
              }{" "}
              · {accessStatus(link)}
            </p>
            <p className="text-muted">
              {copy.expiresAt} {formatDate(link.expiresAt)} · {copy.accessCount}{" "}
              {link.accessCount}
            </p>
            {!link.revokedAt && (
              <div>
                <Button
                  compact
                  variant="plain"
                  disabled={disabled}
                  loading={pending === `revoke-${link.id}`}
                  onClick={() => revoke(link.id)}
                >
                  {copy.revoke}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// Opens a themed dialog for a file owner's recipient and link settings.
export default function FileAccess({ path, filename, onClose }) {
  const heading = useId();
  const description = useId();
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, [dialog]);

  return (
    <dialog
      ref={setDialog}
      onClose={onClose}
      aria-labelledby={heading}
      aria-describedby={description}
      className="workspace-dialog max-w-4xl overflow-hidden! p-0!"
    >
      <div className="max-h-[85dvh] overflow-y-auto">
        <header className="sticky top-0 z-20 flex items-start justify-between gap-3 border-b border-foreground/10 bg-panel p-5 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <FiUsers aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 id={heading} className="type-card-title text-accent">
                {copy.manage}
              </h2>
              <p
                id={description}
                className="truncate text-sm text-muted"
                title={filename}
              >
                {filename}
              </p>
            </div>
          </div>
          <Button compact variant="plain" onClick={() => dialog?.close()}>
            {siteContent.workspace.transfer.done}
          </Button>
        </header>
        {dialog && (
          <Notices target={dialog}>
            <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-2">
              <PeopleAccess path={path} />
              <LinkAccess path={path} />
            </div>
          </Notices>
        )}
      </div>
    </dialog>
  );
}
