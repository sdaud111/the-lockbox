import { useEffect, useRef, useState } from "react";
import {
  PiCheckCircleDuotone,
  PiInfoDuotone,
  PiPaperPlaneTiltDuotone,
} from "react-icons/pi";
import api from "../../lib/axios";
import Button from "../components/Button";
import { LinkReceipt } from "../components/FileAccess";
import FileUploadPicker from "../components/FileUploadPicker";
import FileWorkspace from "../components/FileWorkspace";
import { siteContent } from "../config/siteContent";
import { useInvalidateApiReads } from "../context/apiReads";
import { useErrorNotice } from "../context/useNotice";
import { useApiError } from "../hooks/useApi";
import { formatFileSize, shareExpiry } from "../utils/transfers";

const { uploadLabel, description, details, transfer } = siteContent.workspace;
const labelStyle = "mb-1.5 block text-sm font-semibold";
const maxFilenameLength = 255;

// Opens the upload result in a centered dialog, including any one-time share link.
function UploadResult({ result, onDismiss }) {
  const dialog = useRef(null);
  const Icon = result.error ? PiInfoDuotone : PiCheckCircleDuotone;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onDismiss}
      aria-labelledby="upload-result-heading"
      aria-describedby="upload-result-message"
      className="workspace-dialog h-fit max-w-lg"
    >
      <div className="grid gap-3">
        <header className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
            <Icon aria-hidden="true" className="size-7" />
          </span>
          <h2
            id="upload-result-heading"
            className="type-card-title text-accent"
          >
            {result.name ? transfer.uploaded : transfer.failed}
          </h2>
        </header>
        <div id="upload-result-message" className="grid gap-2">
          {result.name && (
            <p className="rounded-xl border border-foreground/10 bg-field p-3 font-medium wrap-anywhere">
              {result.name}
            </p>
          )}
          {result.message && (
            <p className="text-sm text-muted">{result.message}</p>
          )}
          {result.error && (
            <p className="text-sm leading-relaxed text-muted">{result.error}</p>
          )}
        </div>
        {result.url && <LinkReceipt url={result.url} withinDialog />}
        <div className="mt-2 flex justify-end border-t border-foreground/10 pt-4">
          <Button compact pill onClick={() => dialog.current.close()}>
            {transfer.done}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

// Uploads files and applies the requested access settings.
export default function Home() {
  const [file, setFile] = useState(null);
  const [filename, setFilename] = useState("");
  const [filenameError, setFilenameError] = useState(false);
  const [access, setAccess] = useState("private");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const invalidate = useInvalidateApiReads();
  const describeError = useApiError(false, false);
  const showError = useErrorNotice();
  const extension = file ? file.name.slice(file.name.lastIndexOf(".")) : "";
  const isShared = access !== "private";

  // Resets the draft name for a new file or a cleared selection.
  function handleFileChange(selected) {
    setFile(selected);
    const originalName = selected?.name ?? "";
    const extensionIndex = originalName.lastIndexOf(".");
    const suffixLength = originalName.length - extensionIndex;
    setFilename(
      originalName.slice(
        0,
        Math.min(extensionIndex, maxFilenameLength - suffixLength),
      ),
    );
    setFilenameError(false);
  }

  // Uploads the renamed file once before attempting any separate share request.
  async function upload(event) {
    event.preventDefault();
    if (!file || pending) return;

    const basename = filename.trim();
    if (
      !basename ||
      /^\.+$/.test(basename) ||
      /[\\/]/.test(basename) ||
      Array.from(basename).some(
        (character) =>
          character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      )
    ) {
      setFilenameError(true);
      showError(details.filenameError);
      event.currentTarget.elements.filename.focus();
      return;
    }

    const fields = event.currentTarget.elements;
    const email = fields.recipient?.value.trim();
    const permission = fields.permission?.value;
    const expiry = fields.expiry?.value;
    const formData = new FormData();
    formData.append("file", file, basename + extension);
    setPending(true);
    let uploaded;

    try {
      const { data } = await api.post("/files", formData);
      uploaded = data.file;
      const confirmation = {
        name: uploaded.originalName,
        message: transfer.privateSuccess,
      };
      const path = `/files/${uploaded.id}`;
      if (access === "person") {
        const { data: share } = await api.post(`${path}/shares`, {
          email,
          permission,
          expiresAt: shareExpiry(expiry),
        });
        confirmation.message = share.message;
      } else if (access === "link") {
        const { data: link } = await api.post(`${path}/links`, {
          permission,
          expiresIn: expiry,
        });
        confirmation.url = link.shareUrl;
        confirmation.message = transfer.linkSuccess;
      }
      setResult(confirmation);
    } catch (failure) {
      setResult({
        name: uploaded?.originalName,
        message: uploaded ? transfer.shareError : null,
        error: describeError(failure, siteContent.apiErrors.action),
      });
    } finally {
      if (uploaded) {
        handleFileChange(null);
        setAccess("private");
        invalidate?.([
          "/files",
          siteContent.activity.apiPath,
          "/admin/audit-logs",
        ]);
      }
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="upload-heading"
      className="relative isolate mx-auto w-[90%] py-8"
    >
      <header className="relative mb-6">
        <h1 id="upload-heading" className="type-route-title">
          {uploadLabel}
        </h1>
        <p className="type-section-copy mt-2">{description}</p>
      </header>

      <form className="relative" onSubmit={upload}>
        <section
          className="workspace-panel"
          aria-labelledby="file-details-heading"
        >
          <h2 id="file-details-heading" className="type-card-title">
            {details.heading}
          </h2>
          <FileUploadPicker
            file={file}
            onFileChange={handleFileChange}
            disabled={pending}
          />
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-foreground/10 bg-field/60 px-4 py-2.5 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted">{details.size}</dt>
              <dd className="font-semibold">
                {file ? formatFileSize(file.size) : details.emptyMetadata}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted">{details.type}</dt>
              <dd className="font-semibold">
                {file
                  ? extension.slice(1).toUpperCase()
                  : details.emptyMetadata}
              </dd>
            </div>
          </dl>

          <fieldset
            disabled={pending}
            className="mt-5 grid gap-4 lg:grid-cols-3"
          >
            <div>
              <label htmlFor="transfer-filename" className={labelStyle}>
                {details.filename}
              </label>
              <div className="flex gap-2">
                <input
                  className="workspace-input"
                  id="transfer-filename"
                  name="filename"
                  placeholder={details.filenamePlaceholder}
                  maxLength={maxFilenameLength - extension.length}
                  value={filename}
                  disabled={!file}
                  required
                  aria-invalid={filenameError || undefined}
                  aria-describedby={file ? "filename-extension" : undefined}
                  onChange={(event) => {
                    setFilename(event.target.value);
                    setFilenameError(false);
                  }}
                />
                {file && (
                  <span
                    id="filename-extension"
                    className="grid shrink-0 place-items-center rounded-xl border border-foreground/10 bg-field/60 px-3 font-mono text-sm text-muted"
                  >
                    {extension}
                  </span>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
              <div>
                <label htmlFor="transfer-encryption" className={labelStyle}>
                  {details.encryption}
                </label>
                <select
                  id="transfer-encryption"
                  name="encryption"
                  className="workspace-input"
                  aria-describedby="encryption-note"
                >
                  <option value="aes-256-gcm">
                    {details.encryptionOption}
                  </option>
                </select>
                <p id="encryption-note" className="mt-1.5 text-sm text-muted">
                  {details.encryptionNote}
                </p>
              </div>
              <div>
                <label htmlFor="transfer-access" className={labelStyle}>
                  {details.access}
                </label>
                <select
                  id="transfer-access"
                  name="access"
                  className="workspace-input"
                  value={access}
                  onChange={(event) => setAccess(event.target.value)}
                >
                  {details.accessOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {access === "person" && (
              <div>
                <label htmlFor="transfer-recipient" className={labelStyle}>
                  {details.recipient}
                </label>
                <input
                  type="email"
                  id="transfer-recipient"
                  name="recipient"
                  className="workspace-input"
                  placeholder={details.recipientPlaceholder}
                  required
                />
              </div>
            )}

            {isShared && (
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                <div>
                  <label htmlFor="transfer-permission" className={labelStyle}>
                    {details.permissions}
                  </label>
                  <select
                    id="transfer-permission"
                    name="permission"
                    className="workspace-input"
                  >
                    {details.permissionOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="transfer-expiry" className={labelStyle}>
                    {details.expiry}
                  </label>
                  <select
                    key={access}
                    id="transfer-expiry"
                    name="expiry"
                    className="workspace-input"
                    defaultValue={access === "link" ? "24h" : ""}
                  >
                    {access === "person" && (
                      <option value="">{details.noExpiry}</option>
                    )}
                    {details.expiryOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </fieldset>

          <div className="mt-6">
            <Button
              type="submit"
              pill
              disabled={!file}
              loading={pending}
              icon={<PiPaperPlaneTiltDuotone />}
            >
              {transfer.upload}
            </Button>
          </div>
        </section>
      </form>
      <FileWorkspace className="mt-8" />
      {result && (
        <UploadResult result={result} onDismiss={() => setResult(null)} />
      )}
    </section>
  );
}
