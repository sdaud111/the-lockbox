import {
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { siteContent } from "../config/siteContent";
import {
  ApiReadsContext,
  createApiReads,
  useInvalidateApiReads,
} from "../context/apiReads";
import { useAuth } from "../context/useAuth";
import { useErrorNotice } from "../context/useNotice";

// Returns a safe message for either an application API or Better Auth error.
export function useApiError(publicAccess = false, popup = true) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const showError = useErrorNotice();

  return useCallback(
    (failure, fallback, onNotice) => {
      const status = failure?.response?.status ?? failure?.status;
      const messages = siteContent.apiErrors;
      if (status === 401 && !publicAccess) {
        showError(messages.session, "/login");
        const redirect = () =>
          navigate("/login", {
            replace: true,
            state: { from: pathname + search },
          });
        if (refreshSession) void refreshSession().then(redirect, redirect);
        else void redirect();
        return messages.session;
      }
      const knownMessage = {
        404: publicAccess
          ? siteContent.files.unavailableLink
          : messages.unavailable,
        413: messages.tooLarge,
        415: messages.unsupportedPreview,
        429: messages.cooldown,
      }[status];
      const serverMessage =
        failure?.response?.data?.error ??
        (failure?.status ? failure.message : null);
      const message =
        knownMessage ??
        (status >= 400 &&
        status < 500 &&
        typeof serverMessage === "string" &&
        serverMessage
          ? serverMessage
          : fallback);
      if (popup) {
        const heading = publicAccess
          ? status === 404
            ? siteContent.files.unavailableLinkHeading
            : siteContent.files.linkLoadHeading
          : undefined;
        const dismiss = showError(message, undefined, heading);
        onNotice?.(dismiss);
      }
      return message;
    },
    [
      navigate,
      pathname,
      search,
      publicAccess,
      popup,
      refreshSession,
      showError,
    ],
  );
}

// Reuses authenticated reads across routes and keeps public reads local.
export function useApiQuery(
  path,
  { params, publicAccess = false, fallback = siteContent.apiErrors.load } = {},
) {
  const sharedReads = useContext(ApiReadsContext);
  const [localReads] = useState(createApiReads);
  const reads = !publicAccess && sharedReads ? sharedReads : localReads;
  const key = JSON.stringify([path, params]);
  const subscribe = useCallback(
    (listener) => reads.subscribe(key, listener),
    [reads, key],
  );
  const entry = useSyncExternalStore(subscribe, () => reads.get(key));
  const revision = entry?.revision ?? 0;
  const describeError = useApiError(publicAccess);
  const reportError = useEffectEvent((failure) => {
    let dismiss;
    describeError(failure, fallback, (callback) => {
      dismiss = callback;
    });
    return dismiss;
  });

  useEffect(() => {
    if (!path) return;
    reads.load(key, path, params, publicAccess, revision);
    if (reads === localReads) return () => reads.cancel(key);
  }, [reads, localReads, key, path, params, revision, publicAccess]);

  useEffect(() => {
    if (
      entry?.error &&
      !entry.controller &&
      !entry.invalidated &&
      entry.data === undefined
    )
      return reportError(entry.error);
  }, [entry]);

  // Requests the latest server state after a change or failed load.
  function refresh({ discard = false } = {}) {
    reads.invalidate([path], discard);
  }

  const waiting = Boolean(
    path && (!entry || entry.controller || entry.invalidated),
  );
  return {
    data: entry?.data,
    error: entry?.error,
    loading: waiting && entry?.data === undefined,
    refreshing: waiting && entry?.data !== undefined,
    retrying: waiting && Boolean(entry?.error),
    refresh,
  };
}

// Tracks a pending action and reports failures in the notification area.
export function useApiAction(publicAccess = false) {
  const [pending, setPending] = useState(null);
  const dismissError = useRef(null);
  const reportError = useApiError(publicAccess);
  const invalidate = useInvalidateApiReads();

  // Runs one action at a time and releases the loading state on failure.
  async function run(
    action,
    {
      id = "request",
      fallback = siteContent.apiErrors.action,
      audit = false,
    } = {},
  ) {
    if (pending !== null) return;
    setPending(id);
    dismissError.current?.();
    dismissError.current = null;
    try {
      await action();
      if (audit)
        invalidate?.([siteContent.activity.apiPath, "/admin/audit-logs"]);
    } catch (failure) {
      reportError(failure, fallback, (dismiss) => {
        dismissError.current = dismiss;
      });
    } finally {
      setPending(null);
    }
  }

  return { pending, busy: pending !== null, run };
}
