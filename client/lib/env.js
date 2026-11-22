// Reads the backend origin from Vite's env (client/.env → VITE_API_URL).
// VITE_ variables are embedded in the public bundle, so only put public
// values here — never secrets.
export function readApiUrl(env = import.meta.env) {
  const value = env.VITE_API_URL;
  if (!value) {
    throw new Error(
      "Missing VITE_API_URL. Copy client/.env.example to client/.env and set it to the backend URL.",
    );
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VITE_API_URL must be an absolute URL, got "${value}"`);
  }

  return url.origin;
}

export const API_URL = readApiUrl();
