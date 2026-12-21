import { useParams } from "react-router-dom";
import FileActions from "../components/FileActions";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useApiQuery } from "../hooks/useApi";
import { formatDate, formatFileSize } from "../utils/transfers";

const {
  files: copy,
  workspace: { details },
} = siteContent;

// Resolves a public share link without requiring an account.
export default function SharedLink() {
  const { token } = useParams();
  const path = `/public/links/${encodeURIComponent(token)}`;
  const query = useApiQuery(path, { publicAccess: true });
  const { file, link } = query.data ?? {};

  return (
    <section
      className="public-section mx-auto max-w-3xl"
      aria-labelledby="shared-file-heading"
    >
      <meta name="referrer" content="no-referrer" />
      <div className="workspace-panel grid gap-4">
        <h1 id="shared-file-heading" className="type-route-title">
          {copy.shareHeading}
        </h1>
        <QueryNotice query={query} />
        {file && (
          <>
            <h2 className="type-card-title wrap-anywhere">
              {file.originalName}
            </h2>
            <p className="text-sm text-muted">
              {formatFileSize(file.sizeBytes)} ·{" "}
              {
                details.permissionOptions.find(
                  ({ value }) => value === link.permission,
                )?.label
              }
            </p>
            <p className="text-sm text-muted">
              {copy.expiresAt} {formatDate(link.expiresAt)}
            </p>
            <FileActions
              key={token}
              file={file}
              permission={link.permission}
              path={path}
              publicAccess
            />
          </>
        )}
      </div>
    </section>
  );
}
