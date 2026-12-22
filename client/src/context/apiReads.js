import { createContext, useContext } from "react";
import api from "../../lib/axios";

const freshFor = 60_000;
const maxEntries = 64;

export const ApiReadsContext = createContext(null);

// Stores authenticated reads for one session and coalesces matching requests.
export function createApiReads() {
  const entries = new Map();
  const listeners = new Map();

  // Publishes a new snapshot for one resource and parameter set.
  function update(key, entry) {
    entries.set(key, entry);
    listeners.get(key)?.forEach((listener) => listener());
  }

  // Listens only for changes to the requested key.
  function subscribe(key, listener) {
    const group = listeners.get(key) ?? new Set();
    group.add(listener);
    listeners.set(key, group);
    return () => {
      group.delete(listener);
      if (!group.size) listeners.delete(key);
    };
  }

  // Reuses fresh results and lets stale results remain visible during a read.
  function load(key, path, params, publicAccess, revision) {
    const previous = entries.get(key);
    if (
      (previous?.revision ?? 0) !== revision ||
      previous?.controller ||
      previous?.expiresAt > Date.now()
    )
      return;

    const controller = new AbortController();
    const request = {
      path,
      revision,
      controller,
      data: previous?.data,
      error: previous?.error,
    };
    update(key, request);
    if (entries.size > maxEntries) {
      for (const [entryKey, entry] of entries) {
        if (!listeners.has(entryKey) && !entry.controller)
          entries.delete(entryKey);
        if (entries.size <= maxEntries) break;
      }
    }

    void api
      .get(path, {
        params,
        signal: controller.signal,
        withCredentials: !publicAccess,
      })
      .then(
        ({ data }) => {
          if (entries.get(key) !== request) return;
          update(key, {
            path,
            revision,
            data,
            expiresAt: Date.now() + freshFor,
          });
        },
        (error) => {
          if (entries.get(key) !== request) return;
          const denied = [401, 403, 404].includes(error?.response?.status);
          update(key, {
            path,
            revision,
            data: denied ? undefined : request.data,
            error,
          });
        },
      );
  }

  // Marks affected reads stale and discards superseded responses.
  function invalidate(paths, discard = false) {
    for (const [key, entry] of entries) {
      if (paths && !paths.includes(entry.path)) continue;
      entry.controller?.abort();
      if (!listeners.has(key)) {
        entries.delete(key);
        continue;
      }
      update(key, {
        path: entry.path,
        revision: entry.revision + 1,
        data: discard ? undefined : entry.data,
        error: entry.error,
        invalidated: true,
      });
    }
  }

  // Aborts a local read when its view is removed.
  function cancel(key) {
    const entry = entries.get(key);
    if (!entry?.controller) return;
    entry.controller.abort();
    entries.delete(key);
  }

  return {
    get: (key) => entries.get(key),
    subscribe,
    load,
    invalidate,
    cancel,
  };
}

// Invalidates only the resources affected by a completed operation.
export function useInvalidateApiReads() {
  const reads = useContext(ApiReadsContext);
  return reads?.invalidate;
}
