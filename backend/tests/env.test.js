import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rootCertificates } from "node:tls";
import { loadEnv, readOriginEnv } from "../config/env.js";
import { auth } from "../auth.js";

const validEnv = {
  DATABASE_URL: "postgres://user:db-password@localhost:5432/lockbox",
  BETTER_AUTH_SECRET: "s".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  CLIENT_URL: "http://localhost:5173",
  GOOGLE_CLIENT_ID: "google-id",
  GOOGLE_CLIENT_SECRET: "google-secret",
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SECRET_KEY: "supabase-key",
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
};

describe("readOriginEnv", () => {
  it("returns the origin without a trailing slash or path", () => {
    assert.equal(
      readOriginEnv("CLIENT_URL", { CLIENT_URL: "http://localhost:5173/" }),
      "http://localhost:5173",
    );
    assert.equal(
      readOriginEnv("CLIENT_URL", { CLIENT_URL: "https://app.example.com/x" }),
      "https://app.example.com",
    );
  });

  it("throws when the variable is missing or empty", () => {
    assert.throws(() => readOriginEnv("CLIENT_URL", {}), /Missing.*CLIENT_URL/);
    assert.throws(
      () => readOriginEnv("CLIENT_URL", { CLIENT_URL: "" }),
      /Missing.*CLIENT_URL/,
    );
  });

  it("throws for relative or non-http URLs", () => {
    assert.throws(
      () => readOriginEnv("CLIENT_URL", { CLIENT_URL: "localhost:5173" }),
      /CLIENT_URL/,
    );
    assert.throws(
      () => readOriginEnv("CLIENT_URL", { CLIENT_URL: "/app" }),
      /absolute URL/,
    );
    assert.throws(
      () => readOriginEnv("CLIENT_URL", { CLIENT_URL: "ftp://example.com" }),
      /http or https/,
    );
  });
});

describe("loadEnv", () => {
  it("accepts a complete development configuration", () => {
    const config = loadEnv(validEnv);

    assert.equal(config.NODE_ENV, "development");
    assert.equal(config.PORT, 3000);
    assert.equal(config.CLIENT_URL, "http://localhost:5173");
    assert.deepEqual(config.CLIENT_ORIGINS, [config.CLIENT_URL]);
    assert.equal(config.SUPABASE_URL, "https://project.supabase.co");
    assert.equal(config.SUPABASE_STORAGE_BUCKET, "secure-files");
    assert.ok(Object.isFrozen(config));
  });

  it("adds the local Vite origin to a custom development client", () => {
    const config = loadEnv({ ...validEnv, CLIENT_URL: "https://app.test" });
    assert.deepEqual(config.CLIENT_ORIGINS, [
      "https://app.test",
      "http://localhost:5173",
    ]);
  });

  it("reports every missing variable in one error", () => {
    assert.throws(
      () => loadEnv({}),
      (err) => {
        for (const name of Object.keys(validEnv)) {
          assert.match(err.message, new RegExp(name));
        }
        return true;
      },
    );
  });

  it("treats whitespace-only values as missing", () => {
    assert.throws(
      () => loadEnv({ ...validEnv, GOOGLE_CLIENT_SECRET: "   " }),
      /Missing required environment variable GOOGLE_CLIENT_SECRET/,
    );
  });

  it("rejects a short BETTER_AUTH_SECRET without echoing it", () => {
    assert.throws(
      () => loadEnv({ ...validEnv, BETTER_AUTH_SECRET: "too-short-secret" }),
      (err) => {
        assert.match(err.message, /BETTER_AUTH_SECRET must be at least 32/);
        assert.doesNotMatch(err.message, /too-short-secret/);
        return true;
      },
    );
  });

  it("rejects a non-Postgres DATABASE_URL without echoing credentials", () => {
    assert.throws(
      () =>
        loadEnv({ ...validEnv, DATABASE_URL: "mysql://u:db-password@h/db" }),
      (err) => {
        assert.match(err.message, /DATABASE_URL must start with postgres/);
        assert.doesNotMatch(err.message, /db-password/);
        return true;
      },
    );
  });

  it("loads an optional database CA and rejects unreadable or invalid certificates", () => {
    assert.equal(loadEnv(validEnv).DATABASE_CA, undefined);
    const directory = mkdtempSync(join(tmpdir(), "lockbox-ca-"));
    const filename = join(directory, "provider.crt");
    try {
      const settings = { ...validEnv, DATABASE_CA_FILE: filename };
      assert.throws(
        () => loadEnv(settings),
        /DATABASE_CA_FILE must point to a readable PEM CA certificate/,
      );
      writeFileSync(filename, rootCertificates[0]);
      assert.equal(loadEnv(settings).DATABASE_CA, rootCertificates[0]);
      writeFileSync(filename, "invalid certificate");
      assert.throws(
        () => loadEnv(settings),
        /DATABASE_CA_FILE must point to a readable PEM CA certificate/,
      );
    } finally {
      rmSync(filename, { force: true });
      rmdirSync(directory);
    }
  });

  it("validates PORT and defaults it to 3000", () => {
    assert.equal(loadEnv({ ...validEnv, PORT: "8080" }).PORT, 8080);
    assert.throws(() => loadEnv({ ...validEnv, PORT: "abc" }), /PORT/);
    assert.throws(() => loadEnv({ ...validEnv, PORT: "70000" }), /PORT/);
  });

  it("validates TRUST_PROXY as a non-negative integer hop count and defaults to 0", () => {
    assert.equal(loadEnv(validEnv).TRUST_PROXY, 0);
    assert.equal(loadEnv({ ...validEnv, TRUST_PROXY: "" }).TRUST_PROXY, 0);
    assert.equal(loadEnv({ ...validEnv, TRUST_PROXY: "0" }).TRUST_PROXY, 0);
    assert.equal(loadEnv({ ...validEnv, TRUST_PROXY: "1" }).TRUST_PROXY, 1);
    assert.equal(loadEnv({ ...validEnv, TRUST_PROXY: "2" }).TRUST_PROXY, 2);

    for (const invalid of ["true", "false", "-1", "1.5", "abc", "   "]) {
      assert.throws(
        () => loadEnv({ ...validEnv, TRUST_PROXY: invalid }),
        /TRUST_PROXY/,
      );
    }
  });

  it("validates SUPABASE_STORAGE_BUCKET and defaults it to secure-files", () => {
    assert.equal(
      loadEnv({ ...validEnv, SUPABASE_STORAGE_BUCKET: " custom-bucket " })
        .SUPABASE_STORAGE_BUCKET,
      "custom-bucket",
    );
    assert.throws(
      () => loadEnv({ ...validEnv, SUPABASE_STORAGE_BUCKET: "   " }),
      /SUPABASE_STORAGE_BUCKET must not be empty/,
    );
  });

  it("rejects invalid or wrong-length FILE_ENCRYPTION_KEY without echoing it", () => {
    const wrongLength = Buffer.alloc(16, 2).toString("base64");
    assert.throws(
      () => loadEnv({ ...validEnv, FILE_ENCRYPTION_KEY: wrongLength }),
      (err) => {
        assert.match(err.message, /FILE_ENCRYPTION_KEY must be a base64/);
        assert.doesNotMatch(err.message, new RegExp(wrongLength));
        return true;
      },
    );

    assert.throws(
      () => loadEnv({ ...validEnv, FILE_ENCRYPTION_KEY: "not!valid!base64!" }),
      (err) => {
        assert.match(err.message, /FILE_ENCRYPTION_KEY must be a base64/);
        assert.doesNotMatch(err.message, /not!valid!base64!/);
        return true;
      },
    );
  });

  it("requires https origins in production", () => {
    assert.throws(
      () =>
        loadEnv({
          ...validEnv,
          NODE_ENV: "production",
          SUPABASE_URL: "http://127.0.0.1:54321",
        }),
      (err) => {
        assert.match(err.message, /BETTER_AUTH_URL must use https/);
        assert.match(err.message, /CLIENT_URL must use https/);
        assert.match(err.message, /SUPABASE_URL must use https/);
        return true;
      },
    );

    const config = loadEnv({
      ...validEnv,
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://api.example.com",
      CLIENT_URL: "https://app.example.com",
      SUPABASE_URL: "https://project.supabase.co",
    });
    assert.equal(config.CLIENT_URL, "https://app.example.com");
    assert.deepEqual(config.CLIENT_ORIGINS, [config.CLIENT_URL]);
    assert.equal(config.SUPABASE_URL, "https://project.supabase.co");
  });
});

describe("Better Auth configuration", () => {
  it("uses validated env values for baseURL, secret and trusted origins", () => {
    assert.equal(auth.options.baseURL, process.env.BETTER_AUTH_URL);
    assert.equal(auth.options.secret, process.env.BETTER_AUTH_SECRET);
    assert.deepEqual(auth.options.trustedOrigins, [process.env.CLIENT_URL]);
  });

  it("enables its built-in rate limiter in every environment", () => {
    assert.equal(auth.options.rateLimit.enabled, true);
  });

  it("gives new users the 'user' role and only treats 'admin' as admin", () => {
    const adminPlugin = auth.options.plugins.find((p) => p.id === "admin");

    assert.equal(adminPlugin.options.defaultRole, "user");
    assert.deepEqual(adminPlugin.options.adminRoles, ["admin"]);
  });
});
