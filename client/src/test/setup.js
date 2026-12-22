import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// jsdom exposes dialog elements without their native modal methods.
if (typeof HTMLDialogElement.prototype.showModal !== "function") {
  Object.assign(HTMLDialogElement.prototype, {
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    },
  });
}

// Vitest globals are disabled, so React Testing Library cannot register its
// automatic cleanup; unmount rendered trees and reset storage between tests.
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = "";
  delete document.documentElement.dataset.accent;
});
