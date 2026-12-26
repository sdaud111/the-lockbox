import { describe, it, expect } from "vitest";
import { readApiUrl } from "./env";
import api from "./axios";

describe("readApiUrl", () => {
  it("returns the origin without a trailing slash", () => {
    expect(readApiUrl({ VITE_API_URL: "http://localhost:3000/" })).toBe(
      "http://localhost:3000",
    );
  });

  it.each([
    undefined,
    "   ",
    "/api",
    "ftp://example.com",
    "https://user@example.com",
    "https://example.com/api",
    "https://example.com/?debug",
    "https://example.com/#hash",
  ])("disables backend access for an unusable origin: %s", (value) => {
    expect(readApiUrl({ VITE_API_URL: value })).toBeNull();
  });

  it("requires HTTPS for production builds", () => {
    expect(
      readApiUrl({ VITE_API_URL: "http://localhost:3000", PROD: true }),
    ).toBeNull();
    expect(
      readApiUrl({ VITE_API_URL: "https://api.example.com/", PROD: true }),
    ).toBe("https://api.example.com");
  });
});

describe("axios api instance", () => {
  it("targets VITE_API_URL/api and sends cookies", () => {
    expect(api.defaults.baseURL).toBe("http://api.lockbox.test:3000/api");
    expect(api.defaults.withCredentials).toBe(true);
  });
});
