import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  /** The base URL of the server */
  baseURL: "http://localhost:3000",
  plugins: [adminClient()],
});
