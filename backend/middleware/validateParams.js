const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Checks whether a value is a valid 36-character UUID string.
export function isValidUuid(value) {
  return typeof value === "string" && UUID_RE.test(value);
}

// Returns middleware that validates a UUID route parameter before DB queries.
export function validateUuidParam(
  paramName = "id",
  errorMessage = "Invalid ID",
) {
  return (req, res, next) => {
    if (!isValidUuid(req.params?.[paramName])) {
      return res.status(400).json({ error: errorMessage });
    }
    return next();
  };
}
