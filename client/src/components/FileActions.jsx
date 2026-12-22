import { useEffect, useId, useRef, useState } from "react";
import { generatePath } from "react-router-dom";
import {
  FiCheckCircle,
  FiCopy,
  FiDownload,
  FiEye,
  FiTrash2,
  FiUsers,
} from "react-icons/fi";
import api from "../../lib/axios";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useSuccessNotice } from "../context/useNotice";
import { useApiAction } from "../hooks/useApi";
import { previewExtensions, saveFile } from "../utils/transfers";
import Button from "./Button";
import FileRow from "./FileRow";
import IconAction from "./IconAction";

const { files: copy, apiErrors } = siteContent;

// Asks the owner to confirm deletion in the same style as upload dialogs.
function DeleteFileDialog({ filename, loading, onConfirm, onClose }) {
  const dialog = useRef(null);
  const heading = useId();
  const details = useId();

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      aria-describedby={details}
      onClose={onClose}
      onCancel={(event) => {
        if (loading) event.preventDefault();
      }}
      className="workspace-dialog h-fit max-w-lg"
    >
      <div className="grid gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent/10 text-accent">
            <FiTrash2 aria-hidden="true" className="size-6" />
          </span>
          <h2 id={heading} className="type-card-title text-accent">
            {copy.remove}
          </h2>
        </div>
        <div id={details} className="grid gap-2">
          <p className="rounded-xl border border-foreground/10 bg-field p-3 font-medium wrap-anywhere">
            {filename}
          </p>
          <p className="type-card-copy">{copy.confirmDelete}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-foreground/10 pt-4">
          <Button
            compact
            variant="quiet"
            disabled={loading}
            onClick={() => dialog.current.close()}
          >
            {copy.cancel}
          </Button>
          <Button
            compact
            icon={<FiTrash2 />}
            loading={loading}
            onClick={() => onConfirm(() => dialog.current?.close())}
          >
            {copy.remove}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

// Runs file actions using the effective permission returned by the API.
export default function FileActions({
  file,
  permission,
  path,
  previewTo = generatePath(copy.previewHref, { fileId: file.id }),
  publicAccess = false,
  summary,
  onDelete,
  onUnavailable,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const showSuccess = useSuccessNotice();
  const invalidate = useInvalidateApiReads();
  const { pending, busy, run } = useApiAction(publicAccess);
  const owner = permission === "owner";
  const canDownload = owner || permission === "download";
  const canPreview = previewExtensions.has(file.mimeType);
  const binaryOptions = {
    responseType: "blob",
    withCredentials: !publicAccess,
  };

  // Limits loading feedback to the button that started the request.
  function runFileAction(name, action, fallback) {
    if (busy) return;
    void run(
      async () => {
        try {
          await action();
        } catch (failure) {
          if (failure?.response?.status === 404) onUnavailable?.();
          throw failure;
        }
      },
      { id: name, fallback, audit: name !== "copy" },
    );
  }

  // Saves the plaintext attachment with its stored file name.
  function download() {
    runFileAction("download", async () => {
      const { data } = await api.get(`${path}/download`, binaryOptions);
      saveFile(data, file.originalName);
    });
  }

  // Verifies the uploaded bytes using the server's integrity endpoint.
  function verify() {
    runFileAction(
      "verify",
      async () => {
        const { data } = await api.post(`${path}/verify`);
        if (!data.verified) throw Error(apiErrors.integrity);
        showSuccess(copy.verified);
      },
      apiErrors.integrity,
    );
  }

  // Copies the stored checksum directly from the owned file list.
  function copyHash() {
    runFileAction(
      "copy",
      async () => {
        await navigator.clipboard.writeText(file.sha256);
        showSuccess(copy.hashCopied);
      },
      copy.hashCopyError,
    );
  }

  // Deletes the confirmed file and refreshes the list after success.
  function remove(close) {
    runFileAction("delete", async () => {
      try {
        await api.delete(path);
      } finally {
        close();
      }
      invalidate?.(
        [path, `${path}/shares`, `${path}/links`, "/files/shared-with-me"],
        true,
      );
      onDelete();
    });
  }

  return (
    <div className="grid gap-3">
      {summary ? (
        <FileRow summary={summary}>
          <IconAction
            label={copy.preview}
            hint={canPreview ? copy.previewInTab : apiErrors.unsupportedPreview}
            icon={FiEye}
            disabled={busy || !canPreview}
            leading
            to={previewTo}
            newTab
          />
          {canDownload && (
            <IconAction
              label={copy.download}
              icon={FiDownload}
              loading={pending === "download"}
              disabled={busy}
              leading
              onClick={download}
            />
          )}
          {owner && (
            <>
              <IconAction
                label={copy.manage}
                icon={FiUsers}
                disabled={busy}
                to={generatePath(copy.accessHref, { fileId: file.id })}
              />
              <IconAction
                label={copy.copyHash}
                icon={FiCopy}
                loading={pending === "copy"}
                disabled={busy}
                onClick={copyHash}
              />
              <IconAction
                label={copy.verify}
                icon={FiCheckCircle}
                loading={pending === "verify"}
                disabled={busy}
                onClick={verify}
              />
              <IconAction
                label={copy.remove}
                icon={FiTrash2}
                loading={pending === "delete"}
                disabled={busy}
                hasPopup="dialog"
                onClick={() => setConfirmDelete(true)}
              />
            </>
          )}
        </FileRow>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canPreview && (
            <Button
              compact
              variant="plain"
              icon={<FiEye />}
              to={previewTo}
              newTab
            >
              {copy.preview}
            </Button>
          )}
          {canDownload && (
            <Button
              compact
              variant="plain"
              icon={<FiDownload />}
              loading={pending === "download"}
              disabled={busy}
              onClick={download}
            >
              {copy.download}
            </Button>
          )}
        </div>
      )}
      {!summary && !canPreview && (
        <p className="text-sm text-muted">{copy.previewNote}</p>
      )}
      {confirmDelete && (
        <DeleteFileDialog
          filename={file.originalName}
          loading={pending === "delete"}
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}
