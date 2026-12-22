import { lazy, Suspense, useEffect, useEffectEvent, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../../lib/axios";
import Button from "../components/Button";
import Loader from "../components/Loader";
import QueryNotice from "../components/QueryNotice";
import { siteContent } from "../config/siteContent";
import { useApiError, useApiQuery } from "../hooks/useApi";
import { formatFileSize, previewExtensions } from "../utils/transfers";

const DocumentViewer = lazy(() => import("../components/DocumentViewer"));
const { files: copy } = siteContent;

// Fetches a fresh, authorized copy of the file for this preview tab.
function PreviewContent({ file, path, publicAccess, extension }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const describeError = useApiError(publicAccess, false);
  const reportError = useEffectEvent((error) => {
    setResult({ error: describeError(error, copy.previewError) });
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const { data } = await api.get(`${path}/preview`, {
          responseType: "blob",
          withCredentials: !publicAccess,
          signal,
        });
        if (!signal.aborted) setResult({ blob: data });
      } catch (error) {
        if (!signal.aborted) reportError(error);
      }
    });
    return () => controller.abort();
  }, [path, publicAccess, attempt]);

  // Clears the previous result and checks access again.
  function retry() {
    setResult(null);
    setAttempt((previous) => previous + 1);
  }

  if (result?.error) {
    return (
      <div className="grid min-h-44 content-center justify-items-center gap-4 rounded-2xl bg-field p-4 text-center">
        <p role="status" className="text-muted">
          {result.error}
        </p>
        <Button compact variant="quiet" onClick={retry}>
          {copy.retry}
        </Button>
      </div>
    );
  }
  const loader = <Loader label={copy.loading} centered />;
  if (!result) return loader;

  return (
    <Suspense fallback={loader}>
      <DocumentViewer
        blob={result.blob}
        file={file}
        extension={extension}
        onError={(message) => setResult({ error: message })}
      />
    </Suspense>
  );
}

// Resolves the stored MIME type before displaying an owned or shared preview.
export default function PreviewFile({ publicAccess = false }) {
  const { fileId, token } = useParams();
  const path = publicAccess
    ? `/public/links/${encodeURIComponent(token)}`
    : `/files/${encodeURIComponent(fileId)}`;
  const query = useApiQuery(path, {
    publicAccess,
    fallback: copy.previewError,
  });
  const file = query.data?.file;
  const extension = file && previewExtensions.get(file.mimeType);

  return (
    <section
      className="mx-auto grid w-[90%] gap-6 py-8"
      aria-labelledby="preview-heading"
    >
      {publicAccess && <meta name="referrer" content="no-referrer" />}
      <header>
        <h1 id="preview-heading" className="type-route-title">
          {copy.preview}
        </h1>
      </header>
      <div className="workspace-panel grid gap-4">
        <QueryNotice query={query} centered />
        {file && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="type-card-title text-accent wrap-anywhere">
                {file.originalName}
              </h2>
              <span className="text-sm text-muted">
                {formatFileSize(file.sizeBytes)}
              </span>
            </div>
            {extension ? (
              <PreviewContent
                key={path}
                {...{ file, path, publicAccess, extension }}
              />
            ) : (
              <p className="text-sm text-muted">{copy.previewNote}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
