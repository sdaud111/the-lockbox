import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import { API_URL } from "./env";

// Retries temporary failures of the read-only session check during startup.
async function fetchAuth(input, init) {
  const url = new URL(input instanceof Request ? input.url : input, API_URL);
  const method =
    init?.method ?? (input instanceof Request ? input.method : "GET");
  if (
    url.pathname !== "/api/auth/get-session" ||
    method.toUpperCase() !== "GET"
  ) {
    return fetch(input, init);
  }

  for (const delay of [350, 850, 1500]) {
    try {
      const response = await fetch(input, init);
      if (response.status < 500 || init?.signal?.aborted) return response;
      await response.body?.cancel().catch(() => {});
    } catch (error) {
      if (!(error instanceof TypeError) || init?.signal?.aborted) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
    init?.signal?.throwIfAborted();
  }
  return fetch(input, init);
}

export const authClient = API_URL
  ? createAuthClient({
      baseURL: API_URL,
      fetchOptions: { customFetchImpl: fetchAuth },
      plugins: [adminClient()],
    })
  : null;
