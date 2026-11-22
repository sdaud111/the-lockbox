import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";
import { API_URL } from "./env";

export const authClient = createAuthClient({
  /** The base URL of the server */
  baseURL: API_URL,
  plugins: [adminClient()],
});
