import { describe, it, expect } from "vitest";
import { readApiUrl } from "./env";
import api from "./axios";

describe("readApiUrl", () => {
  it("returns the origin without a trailing slash", () => {
    expect(readApiUrl({ VITE_API_URL: "http://localhost:3000/" })).toBe(
      "http://localhost:3000",
    );
  });

  it("throws a helpful error when VITE_API_URL is missing", () => {
    expect(() => readApiUrl({})).toThrow(/VITE_API_URL/);
  });

  it("throws when VITE_API_URL is not an absolute URL", () => {
    expect(() => readApiUrl({ VITE_API_URL: "/api" })).toThrow(/absolute/);
  });
});

describe("axios api instance", () => {
  it("targets VITE_API_URL/api and sends cookies", () => {
    expect(api.defaults.baseURL).toBe("http://api.lockbox.test:3000/api");
    expect(api.defaults.withCredentials).toBe(true);
  });
});
