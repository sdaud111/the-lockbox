import { useNavigate, useParams } from "react-router-dom";
import FileAccess from "../components/FileAccess";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";
import { useApiQuery } from "../hooks/useApi";

const { files: copy, apiErrors } = siteContent;

// Presents access settings only after the server confirms file ownership.
export default function ManageAccess() {
  const { fileId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const showError = useErrorNotice();
  const invalidate = useInvalidateApiReads();
  const path = `/files/${encodeURIComponent(fileId)}`;
  const query = useApiQuery(path, {
    fallback: apiErrors.accessLoad,
  });
  const file = query.data?.permission === "owner" ? query.data.file : null;

  // Returns to the file list if the selected file becomes unavailable.
  function accessUnavailable() {
    invalidate?.(["/files", path, `${path}/shares`, `${path}/links`], true);
    showError(apiErrors.unavailable, copy.href);
    void navigate(copy.href, { replace: true });
  }

  return (
    <section
      aria-labelledby="manage-access-heading"
      className="relative mx-auto grid w-[90%] gap-6 py-8"
    >
      <header>
        <h1 id="manage-access-heading" className="type-route-title">
          {copy.manage}
        </h1>
        {file && (
          <p className="type-section-copy mt-2 wrap-anywhere">
            {file.originalName}
          </p>
        )}
      </header>
      <QueryNotice query={query} />
      {query.data && !file && <p className="text-muted">{copy.ownerOnly}</p>}
      {file && (
        <FileAccess
          key={user?.id}
          path={path}
          file={file}
          onUnavailable={accessUnavailable}
        />
      )}
    </section>
  );
}
