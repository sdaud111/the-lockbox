const numberFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

const intervals = { "1h": 3600000, "24h": 86400000, "7d": 604800000 };

export const previewTypesByExtension = Object.freeze({
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".pdf": "application/pdf",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
});

export const previewExtensions = new Map(
  Object.entries(previewTypesByExtension).map(([extension, type]) => [
    type,
    extension,
  ]),
);

// Formats file sizes using the same units as the upload limit.
export function formatFileSize(bytes) {
  const kilobyte = 1024;
  const megabyte = kilobyte * kilobyte;
  if (bytes >= megabyte) return `${numberFormat.format(bytes / megabyte)} MB`;
  if (bytes >= kilobyte) return `${numberFormat.format(bytes / kilobyte)} KB`;
  return `${numberFormat.format(bytes)} B`;
}

// Formats backend timestamps in the device's timezone.
export function formatDate(value) {
  return new Date(value).toLocaleString();
}

// Converts the upload form's relative access period to a sharing timestamp.
export function shareExpiry(preset) {
  return preset ? new Date(Date.now() + intervals[preset]).toISOString() : null;
}

// Preserves the local wall-clock time when editing an existing expiry.
export function toDateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

// Downloads a returned blob and releases its temporary URL after the click.
export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
