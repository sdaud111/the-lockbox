import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Vitest globals are disabled, so React Testing Library cannot register its
// automatic cleanup; unmount rendered trees and reset storage between tests.
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = "";
});
