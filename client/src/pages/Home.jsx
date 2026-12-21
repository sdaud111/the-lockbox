import { useState } from "react";
import { Link } from "react-router-dom";
import {
  PiCaretRightBold,
  PiCheckCircleDuotone,
  PiPaperPlaneTiltDuotone,
} from "react-icons/pi";
import BinaryBackground from "../components/BinaryBackground";
import Button from "../components/Button";
import FileUploadPicker from "../components/FileUploadPicker";
import { navigationItems, siteContent } from "../config/siteContent";

const {
  breadcrumbLabel,
  uploadLabel,
  description,
  details,
  preview: previewCopy,
} = siteContent.workspace;
const numberFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});
const labelStyle = "mb-1.5 block text-sm font-semibold";
const maxFilenameLength = 255;

// Formats the selected file size using the same units as the upload limit.
function formatFileSize(bytes) {
  const kilobyte = 1024;
  const megabyte = kilobyte * kilobyte;
  if (bytes >= megabyte) return `${numberFormat.format(bytes / megabyte)} MB`;
  if (bytes >= kilobyte) return `${numberFormat.format(bytes / kilobyte)} KB`;
  return `${numberFormat.format(bytes)} B`;
}

// Renders the protected upload form and previews its configured transfer locally.
export default function Home() {
  const [file, setFile] = useState(null);
  const [filename, setFilename] = useState("");
  const [filenameError, setFilenameError] = useState(false);
  const [access, setAccess] = useState("private");
  const [preview, setPreview] = useState(null);
  const extension = file ? file.name.slice(file.name.lastIndexOf(".")) : "";
  const isShared = access !== "private";

  // Resets the draft name and preview for a new file or a cleared selection.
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
    setPreview(null);
  }

  // Builds a summary from the currently visible transfer settings.
  function handlePreview(event) {
    event.preventDefault();
    if (!file) return;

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
      event.currentTarget.elements.filename.focus();
      return;
    }

    const fields = event.currentTarget.elements;
    const selectedOptions = [
      [details.filename, basename + extension],
      [details.encryption, fields.encryption.selectedOptions[0].text],
      [details.access, fields.access.selectedOptions[0].text],
    ];
    if (access === "person")
      selectedOptions.push([details.recipient, fields.recipient.value]);
    if (isShared) {
      selectedOptions.push(
        [details.permissions, fields.permission.selectedOptions[0].text],
        [details.expiry, fields.expiry.selectedOptions[0].text],
      );
    }
    setPreview(selectedOptions);
  }

  return (
    <section
      aria-labelledby="upload-heading"
      className="relative isolate mx-auto w-[90%] py-7 sm:py-9"
    >
      <BinaryBackground />
      <nav aria-label={breadcrumbLabel} className="relative mb-3">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <li>
            <Link
              to={siteContent.homeHref}
              className="rounded-sm hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {navigationItems[0].label}
            </Link>
          </li>
          <li
            aria-current="page"
            className="flex items-center gap-2 font-semibold text-foreground"
          >
            <PiCaretRightBold
              aria-hidden="true"
              className="size-3 text-subtle"
            />
            {uploadLabel}
          </li>
        </ol>
      </nav>
      <header className="relative mb-6">
        <h1 id="upload-heading" className="type-panel-title">
          {uploadLabel}
        </h1>
        <p className="type-section-copy mt-2">{description}</p>
      </header>

      <form
        className="relative grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-8"
        onChange={() => setPreview(null)}
        onSubmit={handlePreview}
      >
        <FileUploadPicker file={file} onFileChange={handleFileChange} />

        <section
          className="workspace-panel h-screen min-h-96 overflow-y-auto"
          aria-labelledby="file-details-heading"
        >
          <h2 id="file-details-heading" className="type-card-title">
            {details.heading}
          </h2>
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

          <div className="mt-5 grid gap-4">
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
                  aria-describedby={
                    file
                      ? filenameError
                        ? "filename-extension filename-error"
                        : "filename-extension"
                      : undefined
                  }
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
              {filenameError && (
                <p
                  id="filename-error"
                  role="alert"
                  className="mt-2 text-sm text-danger-text"
                >
                  {details.filenameError}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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
              <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

          <div className="mt-6 flex flex-col items-start gap-2.5">
            <Button
              type="submit"
              pill
              disabled={!file}
              icon={<PiPaperPlaneTiltDuotone />}
            >
              {previewCopy.action}
            </Button>
            <p className="text-sm text-muted">{previewCopy.description}</p>
          </div>

          <div aria-live="polite">
            {preview && (
              <div className="mt-5 rounded-xl border border-accent/25 bg-accent/5 px-4 py-4">
                <h3 className="flex items-center gap-2 font-semibold">
                  <PiCheckCircleDuotone
                    aria-hidden="true"
                    className="text-xl text-accent"
                  />
                  {previewCopy.heading}
                </h3>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  {preview.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-muted">{label}</dt>
                      <dd className="mt-0.5 font-semibold wrap-anywhere">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      </form>
    </section>
  );
}
