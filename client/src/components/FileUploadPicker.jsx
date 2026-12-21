import { useRef, useState } from "react";
import {
  PiCloudArrowUpDuotone,
  PiFileDuotone,
  PiFolderOpenDuotone,
  PiTrashDuotone,
} from "react-icons/pi";
import { siteContent } from "../config/siteContent";
import Button from "./Button";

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
const { picker } = siteContent.workspace;

// Checks the file properties available before the server validates its contents.
function getFileError(files) {
  if (files.length !== 1) return picker.oneFile;

  const [file] = files;
  if (!file.size) return picker.empty;
  if (file.size > maxFileSize) return picker.tooLarge;

  const extension = file.name.slice(file.name.lastIndexOf("."));
  return extensions.includes(extension.toLowerCase()) ? "" : picker.unsupported;
}

// Accepts a file from the native picker or by dropping it on the upload area.
export default function FileUploadPicker({ file, onFileChange }) {
  const input = useRef(null);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  // Keeps the previous selection when a replacement fails validation.
  function selectFiles(files) {
    if (!files.length) return;
    const message = getFileError(files);
    setError(message);
    if (!message) onFileChange(files[0]);
  }

  // Allows the same file to be picked again after removal or validation.
  function handlePickerChange(event) {
    selectFiles(event.currentTarget.files);
    event.currentTarget.value = "";
  }

  // Highlights the drop surface only for file drags.
  function handleDragOver(event) {
    event.preventDefault();
    if (Array.from(event.dataTransfer.types).includes("Files"))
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

  // Clears both the selection and any validation error.
  function removeFile() {
    setError("");
    onFileChange(null);
  }

  const chooseLabel = file ? picker.replaceLabel : picker.chooseLabel;
  const FileIcon = file ? PiFileDuotone : PiCloudArrowUpDuotone;

  return (
    <section
      className="workspace-panel flex h-[50vh] min-h-[22rem] flex-col"
      aria-labelledby="file-picker-heading"
    >
      <h2 id="file-picker-heading" className="type-card-title">
        {picker.heading}
      </h2>
      <div
        className={`mt-4 flex min-h-0 flex-1 flex-col items-center justify-center-safe overflow-y-auto rounded-2xl border border-dashed px-4 py-4 text-center transition-colors motion-reduce:transition-none ${isDragging ? "border-accent bg-accent/10" : "border-accent/45 bg-field/60"}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <span className="mb-3 grid size-14 shrink-0 place-items-center rounded-2xl border border-accent/20 bg-accent/10 text-3xl text-accent">
          <FileIcon aria-hidden="true" />
        </span>
        <p
          className="w-full shrink-0 truncate text-lg font-semibold"
          aria-live="polite"
          title={file?.name}
        >
          {file?.name ?? picker.dropLabel}
        </p>
        <p
          id="file-picker-guidance"
          className="mt-2 max-w-xs shrink-0 text-sm leading-relaxed text-muted"
        >
          {picker.guidance}
        </p>
        <input
          ref={input}
          type="file"
          hidden
          accept={extensions.join(",")}
          aria-label={picker.heading}
          aria-describedby="file-picker-guidance"
          onChange={handlePickerChange}
        />
        <div className="mt-4 flex shrink-0 flex-wrap justify-center gap-3">
          <Button
            compact
            pill
            variant="plain"
            icon={<PiFolderOpenDuotone />}
            onClick={() => input.current.click()}
          >
            {chooseLabel}
          </Button>
          {file && (
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-muted hover:text-danger-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              type="button"
              onClick={removeFile}
            >
              <PiTrashDuotone aria-hidden="true" className="text-lg" />
              {picker.removeLabel}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="mt-4 text-sm font-semibold text-danger-text" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
