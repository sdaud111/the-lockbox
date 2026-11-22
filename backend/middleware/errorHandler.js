import { STATUS_CODES } from "node:http";

// Unmatched routes get a JSON 404 instead of Express's HTML page.
export function notFound(req, res) {
  res.status(404).json({ error: "Not found" });
}

// Central error handler. Must be registered last. Clients only ever see a
// generic status message; details (message, stack, cause) are logged
// server-side for 5xx errors and never sent in the response.
export function errorHandler(err, req, res, next) {
  // Response already started (e.g. mid-stream): let Express close it.
  if (res.headersSent) {
    return next(err);
  }

  const status = err?.status ?? err?.statusCode;

  // Client errors raised by middleware (e.g. body-parser 400 malformed JSON,
  // 413 payload too large). Use the standard status text, not err.message,
  // which can echo request content.
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return res
      .status(status)
      .json({ error: STATUS_CODES[status] ?? "Bad Request" });
  }

  console.error(err);
  res.status(500).json({ error: "Internal server error" });
}
