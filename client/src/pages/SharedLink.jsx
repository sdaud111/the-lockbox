import { generatePath, useParams } from "react-router-dom";
import { FiClock, FiFileText, FiLink } from "react-icons/fi";
import FileActions from "../components/FileActions";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useApiQuery } from "../hooks/useApi";
import { formatFileSize } from "../utils/transfers";

const {
  files: copy,
  workspace: { details },
} = siteContent;
const expiryDate = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

// Resolves a public share link without requiring an account.
export default function SharedLink() {
  const { token } = useParams();
  const path = `/public/links/${encodeURIComponent(token)}`;
  const query = useApiQuery(path, {
    publicAccess: true,
    fallback: copy.linkLoadMessage,
  });
  const { file, link } = query.data ?? {};
  const canDownload = link?.permission === "download";
  const permission = details.permissionOptions.find(
    ({ value }) => value === link?.permission,
  )?.label;
  const unavailable = query.error?.response?.status === 404;

  return (
    <section
      className="public-section mx-auto max-w-3xl"
      aria-labelledby="shared-file-heading"
    >
      <meta name="referrer" content="no-referrer" />
      <div className="workspace-panel grid gap-5">
        <header className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-xl text-accent">
            <FiLink aria-hidden="true" />
          </span>
          <h1 id="shared-file-heading" className="type-route-title">
            {copy.shareHeading}
          </h1>
        </header>
        {unavailable && (
          <div className="rounded-xl border border-foreground/10 bg-field p-4">
            <h2 className="type-card-title text-accent">
              {copy.unavailableLinkHeading}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {copy.unavailableLink}
            </p>
          </div>
        )}
        <QueryNotice query={query} centered />
        {file && link && (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-foreground/10 bg-field p-4">
              <FiFileText
                aria-hidden="true"
                className="size-6 shrink-0 text-accent"
              />
              <div className="min-w-0">
                <h2 className="type-card-title wrap-anywhere">
                  {file.originalName}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {formatFileSize(file.sizeBytes)}
                </p>
              </div>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-muted">
                  {copy.sharePermission}
                </dt>
                <dd className="mt-1 font-semibold text-accent">{permission}</dd>
              </div>
              {link.expiresAt && (
                <div>
                  <dt className="text-xs font-semibold text-muted">
                    {copy.expiresAt}
                  </dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <FiClock aria-hidden="true" className="shrink-0" />
                    <time dateTime={link.expiresAt}>
                      {expiryDate.format(new Date(link.expiresAt))}
                    </time>
                  </dd>
                </div>
              )}
            </dl>
            <div className="grid gap-3 border-t border-foreground/10 pt-4">
              <p className="text-sm text-muted">
                {canDownload ? copy.shareDownloadHint : copy.shareViewHint}
              </p>
              <FileActions
                key={token}
                file={file}
                permission={link.permission}
                path={path}
                previewTo={generatePath(copy.sharedPreviewHref, {
                  token: encodeURIComponent(token),
                })}
                publicAccess
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
