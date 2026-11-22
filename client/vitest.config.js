import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.js";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.js"],
      include: ["src/**/*.test.{js,jsx}", "lib/**/*.test.{js,jsx}"],
      restoreMocks: true,
      // Fixed value so tests never depend on a developer's client/.env.
      env: { VITE_API_URL: "http://api.lockbox.test:3000" },
    },
  }),
);
