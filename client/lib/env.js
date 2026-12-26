// Returns a usable backend origin or null to keep only public pages available.
export function readApiUrl({ VITE_API_URL, PROD }) {
  if (!VITE_API_URL?.trim()) return null;

  let url;
  try {
    url = new URL(VITE_API_URL);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && (PROD || url.protocol !== "http:"))
    return null;
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    return null;

  return url.origin;
}

export const API_URL = readApiUrl({
  VITE_API_URL: import.meta.env.VITE_API_URL,
  PROD: import.meta.env.PROD,
});
