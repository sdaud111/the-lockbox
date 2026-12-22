import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FiEye, FiFolder, FiTrash2 } from "react-icons/fi";
import {
  PiCloudArrowUpDuotone,
  PiFileDuotone,
  PiFolderOpenDuotone,
} from "react-icons/pi";
import { siteContent } from "../config/siteContent";
import { useErrorNotice } from "../context/useNotice";
import { previewTypesByExtension } from "../utils/transfers";
import Button from "./Button";
import FilePreview from "./FilePreview";
import IconAction from "./IconAction";
import Loader from "./Loader";

const extensions = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
];
const maxFileSize = 10 * 1024 * 1024;
const maxTextPreviewSize = 128 * 1024;
const { picker } = siteContent.workspace;
const { files: copy, apiErrors } = siteContent;
const DocumentViewer = lazy(() => import("./DocumentViewer"));

// Normalizes the file extension for validation and local preview.
function getExtension(file) {
  return file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
}

// Checks the file properties available before the server validates its contents.
function getFileError(files) {
  if (files.length !== 1) return picker.oneFile;

  const [file] = files;
  if (!file.size) return picker.empty;
  if (file.size > maxFileSize) return picker.tooLarge;

  return extensions.includes(getExtension(file)) ? "" : picker.unsupported;
}

// Previews a selected file in a dialog without starting an upload.
function UploadFilePreview({ file, type, onClose }) {
  const dialog = useRef(null);
  const showError = useErrorNotice();
  const [text, setText] = useState(null);
  const isText = type.startsWith("text/");
  const isDocument = !isText && !type.startsWith("image/");
  const bytes = useMemo(
    () => (isText ? null : file.slice(0, file.size, type)),
    [file, isText, type],
  );

  const reportPreviewError = useCallback(
    (message = picker.previewError) => {
      dialog.current.close();
      showError(message);
    },
    [showError],
  );

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (!isText) return;
    let active = true;
    file
      .slice(0, maxTextPreviewSize)
      .text()
      .then(
        (content) => {
          if (active) setText(content);
        },
        () => {
          if (active) reportPreviewError();
        },
      );
    return () => {
      active = false;
    };
  }, [file, isText, reportPreviewError]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="upload-preview-heading"
      className={`workspace-dialog ${isDocument ? "max-w-5xl" : "max-w-2xl"}`}
    >
      <div className="grid gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="upload-preview-heading"
            className="type-card-title text-accent"
          >
            {copy.preview}
          </h2>
          <Button
            compact
            variant="plain"
            onClick={() => dialog.current.close()}
          >
            {copy.closePreview}
          </Button>
        </header>
        <p className="text-sm font-medium text-muted wrap-anywhere">
          {file.name}
        </p>
        {isDocument ? (
          <Suspense fallback={<Loader label={copy.loading} centered />}>
            <DocumentViewer
              blob={bytes}
              extension={getExtension(file)}
              file={{ originalName: file.name, mimeType: type }}
              onError={reportPreviewError}
            />
          </Suspense>
        ) : isText && text === null ? (
          <Loader label={copy.loading} centered />
        ) : (
          <FilePreview
            name={file.name}
            text={isText ? text : undefined}
            blob={bytes}
            onError={() => reportPreviewError()}
          />
        )}
        {isText && file.size > maxTextPreviewSize && (
          <p className="text-sm text-muted">{picker.previewExcerpt}</p>
        )}
      </div>
    </dialog>
  );
}

// Accepts a file from the native picker or by dropping it on the upload area.
export default function FileUploadPicker({
  file,
  onFileChange,
  disabled = false,
}) {
  const input = useRef(null);
  const showError = useErrorNotice();
  const [isDragging, setIsDragging] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);

  // Keeps the previous selection when a replacement fails validation.
  function selectFiles(files) {
    if (disabled || !files.length) return;
    const message = getFileError(files);
    if (message) showError(message);
    else onFileChange(files[0]);
  }

  // Allows the same file to be picked again after removal or validation.
  function handlePickerChange(event) {
    selectFiles(event.currentTarget.files);
    event.currentTarget.value = "";
  }

  // Highlights the drop surface only for file drags.
  function handleDragOver(event) {
    event.preventDefault();
    if (!disabled && Array.from(event.dataTransfer.types).includes("Files"))
      setIsDragging(true);
  }

  // Preserves the highlight while the pointer moves within the drop area.
  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget))
      setIsDragging(false);
  }

  // Stops the browser from opening files dropped on the picker.
  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    selectFiles(event.dataTransfer.files);
  }

  const previewType = file ? previewTypesByExtension[getExtension(file)] : null;
  const FileIcon = file ? PiFileDuotone : PiCloudArrowUpDuotone;

  return (
    <section className="mt-4 min-w-0" aria-labelledby="file-picker-heading">
      <h3 id="file-picker-heading" className="sr-only">
        {picker.heading}
      </h3>
      <div
        className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border-b border-foreground/10 px-2 py-3 transition-colors motion-reduce:transition-none sm:grid-cols-[auto_minmax(0,1fr)_auto] ${isDragging ? "bg-accent/10" : ""}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-2xl text-accent">
          <FileIcon aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p
            className="truncate font-semibold"
            aria-live="polite"
            title={file?.name}
          >
            {file?.name ?? picker.dropLabel}
          </p>
          <p id="file-picker-guidance" className="mt-1 text-sm text-muted">
            {picker.guidance}
          </p>
        </div>
        <input
          ref={input}
          type="file"
          hidden
          disabled={disabled}
          accept={extensions.join(",")}
          aria-label={picker.heading}
          aria-describedby="file-picker-guidance"
          onChange={handlePickerChange}
        />
        <div className="col-start-2 flex min-h-10 items-center sm:col-start-auto sm:min-h-11 sm:min-w-44 sm:justify-end xl:min-h-13">
          {file ? (
            <div
              role="group"
              aria-label={picker.actions}
              className="flex items-center gap-1.5"
            >
              <IconAction
                label={copy.preview}
                hint={previewType ? undefined : apiErrors.unsupportedPreview}
                icon={FiEye}
                disabled={disabled || !previewType}
                hasPopup="dialog"
                leading
                onClick={() => setPreviewFile(file)}
              />
              <IconAction
                label={picker.replaceLabel}
                icon={FiFolder}
                disabled={disabled}
                onClick={() => input.current.click()}
              />
              <IconAction
                label={picker.removeLabel}
                icon={FiTrash2}
                disabled={disabled}
                onClick={() => onFileChange(null)}
              />
            </div>
          ) : (
            <Button
              compact
              pill
              variant="plain"
              disabled={disabled}
              icon={<PiFolderOpenDuotone />}
              onClick={() => input.current.click()}
            >
              {picker.chooseLabel}
            </Button>
          )}
        </div>
      </div>
      {previewType && previewFile === file && (
        <UploadFilePreview
          file={file}
          type={previewType}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </section>
  );
}
