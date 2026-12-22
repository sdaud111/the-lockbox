import { useState } from "react";
import { generatePath, Link } from "react-router-dom";
import {
  FiArrowRight,
  FiDownload,
  FiFileText,
  FiRefreshCw,
  FiShare2,
  FiUpload,
  FiUsers,
} from "react-icons/fi";
import { siteContent } from "../config/siteContent";
import { useApiQuery } from "../hooks/useApi";
import { previewExtensions } from "../utils/transfers";
import Button from "./Button";
import FileRow from "./FileRow";
import IconAction from "./IconAction";
import InitialsAvatar from "./InitialsAvatar";
import Pagination from "./Pagination";
import QueryNotice from "./QueryNotice";

const { profile: copy, files } = siteContent;
const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const filesPerPage = 3;

// Pages through the cached outgoing or incoming transfers three at a time.
function RecentFiles({
  title,
  records,
  query,
  dateField,
  empty,
  tools,
  received = false,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(
    1,
    Math.ceil((records?.length ?? 0) / filesPerPage),
  );
  const page = Math.min(currentPage, totalPages);
  const first = (page - 1) * filesPerPage;
  const visible = records?.slice(first, first + filesPerPage);

  return (
    <section
      aria-label={title}
      className="workspace-panel grid grid-rows-[auto_1fr_auto] gap-4"
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="type-card-title text-accent">{title}</h2>
        {tools}
      </div>
      <div className="min-h-[calc(var(--profile-file-row)*3+2px)] [--profile-file-row:5.5rem] sm:[--profile-file-row:4.5rem]">
        <QueryNotice query={query} />
        {records?.length === 0 && <p className="text-sm text-muted">{empty}</p>}
        {visible?.length > 0 && (
          <ul className="workspace-list">
            {visible.map((file) => {
              const timestamp = file[dateField];
              const sender = file.owner?.name || file.owner?.email;
              const preview = previewExtensions.has(file.mimeType);
              return (
                <li
                  key={file.shareId ?? file.id}
                  className="workspace-list-item grid min-h-(--profile-file-row) items-center"
                >
                  <FileRow
                    compact
                    summary={
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                          <FiFileText aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          {preview ? (
                            <Link
                              to={generatePath(files.previewHref, {
                                fileId: file.id,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block truncate rounded-sm font-semibold text-accent hover:underline focus-visible:outline focus-visible:outline-accent"
                              title={files.previewInTab}
                            >
                              {file.originalName}
                            </Link>
                          ) : (
                            <p
                              className="truncate font-semibold text-accent"
                              title={file.originalName}
                            >
                              {file.originalName}
                            </p>
                          )}
                          <p className="flex min-w-0 flex-col gap-x-3 text-sm text-muted sm:flex-row">
                            {sender && (
                              <span className="truncate" title={sender}>
                                {files.sharedBy} {sender}
                              </span>
                            )}
                            {timestamp && (
                              <time
                                dateTime={timestamp}
                                className="truncate sm:shrink-0"
                              >
                                {date.format(new Date(timestamp))}
                              </time>
                            )}
                          </p>
                        </div>
                      </div>
                    }
                  >
                    {!received && (
                      <IconAction
                        label={files.manage}
                        icon={FiUsers}
                        to={generatePath(files.accessHref, { fileId: file.id })}
                      />
                    )}
                  </FileRow>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="flex justify-end border-t border-foreground/10 pt-4">
        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={(nextPage) => setCurrentPage(nextPage)}
          alwaysVisible
        />
      </div>
    </section>
  );
}

// Shows a themed profile cover, identity, and sums from the current file lists.
export default function ProfileOverview({ user }) {
  const [showShared, setShowShared] = useState(false);
  const owned = useApiQuery("/files");
  const incoming = useApiQuery("/files/shared-with-me", {
    fallback: siteContent.apiErrors.sharedLoad,
  });
  const shared = owned.data?.files
    ?.filter((file) => file.lastSharedAt)
    .sort(
      (first, second) =>
        Date.parse(second.lastSharedAt) - Date.parse(first.lastSharedAt),
    );
  const displayName = user.name?.trim() || user.email;
  const names = displayName.split(/\s+/);
  const initials = [names[0], names.length > 1 ? names.at(-1) : ""]
    .map((name) => Array.from(name)[0] ?? "")
    .join("")
    .toUpperCase();
  const metrics = [
    { label: copy.uploaded, value: owned.data?.files?.length, icon: FiUpload },
    { label: copy.shared, value: shared?.length, icon: FiShare2 },
    {
      label: copy.received,
      value: incoming.data?.files?.length,
      icon: FiDownload,
    },
  ];

  // Refreshes sharing changes made from another account or browser.
  function refreshFiles() {
    owned.refresh();
    incoming.refresh();
  }

  return (
    <>
      <section
        aria-label={copy.overview}
        className="overflow-hidden rounded-3xl border border-foreground/10 bg-panel shadow-xl shadow-overlay/5"
      >
        <div
          aria-hidden="true"
          className="profile-cover h-28 border-b border-accent/15 sm:h-40 lg:h-48"
        />
        <div className="grid items-end gap-6 p-5 pt-0 sm:px-7 sm:pb-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-end sm:gap-5">
            <InitialsAvatar
              initials={initials}
              className="relative -mt-12 size-25 rounded-full border-4 border-panel bg-panel shadow-lg sm:-mt-15 sm:size-32"
            />
            <div className="min-w-0 sm:pb-2">
              <h2 className="type-panel-title wrap-anywhere">{displayName}</h2>
              {user.email !== displayName && (
                <p className="mt-1 text-sm text-muted wrap-anywhere">
                  {user.email}
                </p>
              )}
            </div>
          </div>
          <dl className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div
                key={label}
                className="grid min-w-0 gap-1.5 rounded-2xl border border-accent/15 bg-field p-3 sm:p-4"
              >
                <dt className="order-2 text-xs font-semibold text-muted sm:text-sm">
                  {label}
                </dt>
                <dd className="order-1 flex items-center justify-between gap-1 text-2xl font-semibold text-accent sm:text-3xl">
                  {value?.toLocaleString() ??
                    siteContent.workspace.details.emptyMetadata}
                  <Icon
                    aria-hidden="true"
                    className="hidden shrink-0 text-base sm:block"
                  />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="flex items-center justify-end gap-3">
        <IconAction
          label={copy.refreshFiles}
          icon={FiRefreshCw}
          loading={owned.refreshing || incoming.refreshing}
          disabled={owned.loading || incoming.loading}
          onClick={refreshFiles}
        />
        <Button compact to={files.href} variant="quiet" icon={<FiArrowRight />}>
          {files.heading}
        </Button>
      </div>
      <div className="grid auto-rows-fr gap-5 lg:grid-cols-2">
        <RecentFiles
          key={showShared ? "shared" : "uploaded"}
          title={showShared ? copy.recentShared : copy.recentUploaded}
          records={showShared ? shared : owned.data?.files}
          query={owned}
          dateField={showShared ? "lastSharedAt" : "createdAt"}
          empty={showShared ? copy.nothingShared : files.emptyOwned}
          tools={
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label={copy.recentFileFilter}
            >
              <Button
                compact
                pressed={!showShared}
                variant={showShared ? "quiet" : "solid"}
                onClick={() => setShowShared(false)}
              >
                {copy.uploaded}
              </Button>
              <Button
                compact
                pressed={showShared}
                variant={showShared ? "solid" : "quiet"}
                onClick={() => setShowShared(true)}
              >
                {copy.shared}
              </Button>
            </div>
          }
        />
        <RecentFiles
          title={copy.recentReceived}
          records={incoming.data?.files}
          query={incoming}
          dateField="sharedAt"
          empty={files.emptyReceived}
          received
        />
      </div>
    </>
  );
}
