import "dotenv/config";

// Central, validated backend configuration. Import values from here instead
// of reading process.env elsewhere. Validation runs once at import time and
// throws a single error listing every problem, so a misconfigured server
// fails fast instead of starting with a broken or permissive setup.
// Error messages never include secret values.

const DEFAULT_PORT = 3000;
const MIN_SECRET_LENGTH = 32;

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
    DATABASE_URL: check(() => readDatabaseUrl(env)),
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

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration (see backend/.env.example):\n- ${errors.join("\n- ")}`,
    );
  }

  return Object.freeze(config);
}

export const env = loadEnv();

export const { CLIENT_URL, BETTER_AUTH_URL } = env;
