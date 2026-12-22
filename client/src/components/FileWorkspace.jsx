import { useId } from "react";
import { siteContent } from "../config/siteContent";
import { useApiQuery } from "../hooks/useApi";
import FileActions from "./FileActions";
import Loader from "./Loader";
import QueryNotice from "./QueryNotice";

const {
  files: copy,
  workspace: { details },
} = siteContent;
const fileDate = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const fileTime = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

// Displays a file date in the same local format across the workspace.
function FileTime({ value }) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;

  return (
    <time dateTime={value} className="whitespace-nowrap tabular-nums">
      {fileDate.format(date)} · {fileTime.format(date)}
    </time>
  );
}

// Shows the relevant date and access details for each file.
function FileSummary({ file, received }) {
  const sender = file.owner?.name || file.owner?.email;
  const permission = details.permissionOptions.find(
    ({ value }) => value === file.permission,
  )?.label;

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
        <p
          className="max-w-full truncate font-semibold text-accent"
          title={file.originalName}
        >
          {file.originalName}
        </p>
        <span className="text-sm text-muted">
          <FileTime value={received ? file.sharedAt : file.createdAt} />
        </span>
      </div>
      {received && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          {sender && (
            <span className="wrap-anywhere">
              {copy.sharedBy} {sender}
            </span>
          )}
          {permission && (
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
              {permission}
            </span>
          )}
          {file.expiresAt && (
            <span>
              {copy.expiresAt} <FileTime value={file.expiresAt} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Lists either the user's owned files or their active incoming shares.
export default function FileWorkspace({ received = false, className = "" }) {
  const heading = useId();
  const query = useApiQuery(received ? "/files/shared-with-me" : "/files", {
    fallback: received ? siteContent.apiErrors.sharedLoad : undefined,
  });
  const files = query.data?.files;

  return (
    <section
      className={`workspace-panel relative grid gap-4 ${className}`}
      aria-labelledby={heading}
    >
      <div className="flex items-center gap-2.5">
        <h2 id={heading} className="type-card-title text-accent">
          {received ? copy.received : copy.owned}
        </h2>
        {query.loading && !query.retrying && <Loader label={copy.loading} />}
      </div>
      {query.error && <QueryNotice query={query} />}
      {files?.length === 0 && (
        <p className="text-sm text-muted">
          {received ? copy.emptyReceived : copy.emptyOwned}
        </p>
      )}
      {files?.length > 0 && (
        <ul className="workspace-list">
          {files.map((file) => (
            <li
              key={received ? file.shareId : file.id}
              className="workspace-list-item"
            >
              <FileActions
                file={file}
                permission={received ? file.permission : "owner"}
                path={`/files/${file.id}`}
                summary={<FileSummary file={file} received={received} />}
                onDelete={received ? undefined : query.refresh}
                onUnavailable={
                  received ? () => query.refresh({ discard: true }) : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
