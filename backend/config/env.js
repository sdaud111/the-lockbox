import "dotenv/config";
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Central, validated backend configuration. Import values from here instead
// of reading process.env elsewhere. Validation runs once at import time and
// throws a single error listing every problem, so a misconfigured server
// fails fast instead of starting with a broken or permissive setup.
// Error messages never include secret values.

const DEFAULT_PORT = 3000;
const MIN_SECRET_LENGTH = 32;
const DEFAULT_STORAGE_BUCKET = "secure-files";
const ENCRYPTION_KEY_BYTES = 32;
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const BACKEND_DIRECTORY = fileURLToPath(new URL("../", import.meta.url));

// Reads an http(s) URL from the environment and returns its origin
// (scheme + host + port, no trailing slash) — the exact form CORS and
// Better Auth compare against.
export function readOriginEnv(name, env = process.env) {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute URL, got "${value}"`);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${name} must use http or https, got "${value}"`);
  }

  return url.origin;
}

function readRequired(name, env) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

// The value may contain a password, so it is never echoed in errors.
function readDatabaseUrl(env) {
  const value = readRequired("DATABASE_URL", env);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("DATABASE_URL must be a valid connection URL");
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error(
      "DATABASE_URL must start with postgres:// or postgresql://",
    );
  }
  return value;
}

// Loads the optional provider CA relative to the backend directory.
function readDatabaseCa(env) {
  const filename = env.DATABASE_CA_FILE?.trim();
  if (!filename) return undefined;

  try {
    const certificate = readFileSync(
      resolve(BACKEND_DIRECTORY, filename),
      "utf8",
    );
    if (new X509Certificate(certificate).ca) return certificate;
  } catch {
    // Report the setting without echoing the file path or contents.
  }
  throw new Error(
    "DATABASE_CA_FILE must point to a readable PEM CA certificate",
  );
}

function readSecret(env) {
  const value = readRequired("BETTER_AUTH_SECRET", env);
  if (value.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `BETTER_AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters (generate with: openssl rand -base64 32)`,
    );
  }
  return value;
}

function readPort(env) {
  if (!env.PORT) return DEFAULT_PORT;
  const port = Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${env.PORT}"`,
    );
  }
  return port;
}

function readStorageBucket(env) {
  if (env.SUPABASE_STORAGE_BUCKET === undefined) {
    return DEFAULT_STORAGE_BUCKET;
  }
  const value = env.SUPABASE_STORAGE_BUCKET.trim();
  if (!value) {
    throw new Error("SUPABASE_STORAGE_BUCKET must not be empty");
  }
  return value;
}

// Master KEK for AES-256-GCM envelope encryption. Never echoed in errors.
function readEncryptionKey(env) {
  const value = readRequired("FILE_ENCRYPTION_KEY", env);
  const validFormat = value.length % 4 === 0 && BASE64_RE.test(value);
  const decodedLength = validFormat ? Buffer.from(value, "base64").length : 0;
  if (!validFormat || decodedLength !== ENCRYPTION_KEY_BYTES) {
    throw new Error(
      "FILE_ENCRYPTION_KEY must be a base64-encoded 32-byte key (generate with: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\")",
    );
  }
  return value;
}

// Reads a non-negative integer proxy hop count (rejects boolean/permissive values).
function readTrustProxy(env) {
  const raw = env.TRUST_PROXY;
  if (raw === undefined || raw === "") {
    return 0;
  }
  const trimmed = String(raw).trim();
  const hops = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  if (!Number.isSafeInteger(hops) || hops < 0) {
    throw new Error(
      `TRUST_PROXY must be a non-negative integer hop count (e.g. 0 or 1), got "${raw}"`,
    );
  }
  return hops;
}

// In production, cookies and credentials must only travel over TLS.
function requireHttpsInProduction(name, origin, isProduction) {
  if (isProduction && origin && !origin.startsWith("https://")) {
    throw new Error(`${name} must use https when NODE_ENV=production`);
  }
}

export function loadEnv(env = process.env) {
  const errors = [];
  const check = (read) => {
    try {
      return read();
    } catch (err) {
      errors.push(err.message);
      return undefined;
    }
  };

  const isProduction = env.NODE_ENV === "production";

  const config = {
    NODE_ENV: env.NODE_ENV || "development",
    PORT: check(() => readPort(env)),
    TRUST_PROXY: check(() => readTrustProxy(env)),
    DATABASE_URL: check(() => readDatabaseUrl(env)),
    DATABASE_CA: check(() => readDatabaseCa(env)),
    BETTER_AUTH_SECRET: check(() => readSecret(env)),
    // Backend origin: Better Auth's baseURL (OAuth callbacks, cookies).
    BETTER_AUTH_URL: check(() => readOriginEnv("BETTER_AUTH_URL", env)),
    // Frontend origin: allowed by CORS and trusted by Better Auth.
    CLIENT_URL: check(() => readOriginEnv("CLIENT_URL", env)),
    GOOGLE_CLIENT_ID: check(() => readRequired("GOOGLE_CLIENT_ID", env)),
    GOOGLE_CLIENT_SECRET: check(() =>
      readRequired("GOOGLE_CLIENT_SECRET", env),
    ),
    SUPABASE_URL: check(() => readOriginEnv("SUPABASE_URL", env)),
    SUPABASE_SECRET_KEY: check(() => readRequired("SUPABASE_SECRET_KEY", env)),
    SUPABASE_STORAGE_BUCKET: check(() => readStorageBucket(env)),
    FILE_ENCRYPTION_KEY: check(() => readEncryptionKey(env)),
  };

  check(() =>
    requireHttpsInProduction(
      "BETTER_AUTH_URL",
      config.BETTER_AUTH_URL,
      isProduction,
    ),
  );
  check(() =>
    requireHttpsInProduction("CLIENT_URL", config.CLIENT_URL, isProduction),
  );
  check(() =>
    requireHttpsInProduction("SUPABASE_URL", config.SUPABASE_URL, isProduction),
  );

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration (see backend/.env.example):\n- ${errors.join("\n- ")}`,
    );
  }

  const origins = new Set([config.CLIENT_URL]);
  if (config.NODE_ENV === "development") {
    origins.add("http://localhost:5173");
  }
  config.CLIENT_ORIGINS = Object.freeze([...origins]);

  return Object.freeze(config);
}

export const env = loadEnv();

export const { CLIENT_URL, BETTER_AUTH_URL } = env;
