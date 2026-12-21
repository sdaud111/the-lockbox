// Preloaded via `node --import` before any test file.
// dotenv never overrides variables that are already set, so these values win
// over backend/.env and keep tests away from real services. The database URL
// points at a closed local port: any accidental query fails fast.
const testEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgres://test:test@127.0.0.1:1/lockbox_test",
  DATABASE_CA_FILE: "",
  BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters-long",
  BETTER_AUTH_URL: "http://api.lockbox.test:3000",
  // Deliberately not localhost:5173, so tests prove origins come from env.
  CLIENT_URL: "http://client.lockbox.test:5173",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  SUPABASE_URL: "http://127.0.0.1:1",
  SUPABASE_SECRET_KEY: "test-supabase-key",
  SUPABASE_STORAGE_BUCKET: "test-bucket",
  FILE_ENCRYPTION_KEY: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=",
};

Object.assign(process.env, testEnv);
