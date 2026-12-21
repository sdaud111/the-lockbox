import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../lib/axios";
import { siteContent } from "../config/siteContent";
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
        const dismiss = showError(message);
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

// Loads a resource and ignores any response from an obsolete request.
export function useApiQuery(
  path,
  { params, version, publicAccess = false } = {},
) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const dismissError = useRef(null);
  const describeError = useApiError(publicAccess);
  const key = JSON.stringify([path, params, version, publicAccess]);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api
      .get(path, {
        params,
        signal: controller.signal,
        withCredentials: !publicAccess,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        dismissError.current?.();
        dismissError.current = null;
        setResult({ key, path, revision, data });
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        dismissError.current?.();
        const error = describeError(
          failure,
          siteContent.apiErrors.load,
          (dismiss) => {
            dismissError.current = dismiss;
          },
        );
        setResult({ key, path, revision, error });
      });
    return () => controller.abort();
  }, [path, key, params, revision, publicAccess, describeError]);

  // Requests the latest server state after a change or failed load.
  function refresh() {
    setRevision((previous) => previous + 1);
  }

  const sameRequest = result?.key === key ? result : null;
  const current = sameRequest?.revision === revision ? sameRequest : null;
  const loading = Boolean(path && !current);
  return {
    data: current?.data,
    previousData: result?.path === path ? result?.data : undefined,
    error: sameRequest?.error,
    loading,
    retrying: loading && Boolean(sameRequest?.error),
    refresh,
  };
}

// Tracks a pending action and reports failures in the notification area.
export function useApiAction(publicAccess = false) {
  const [pending, setPending] = useState(null);
  const dismissError = useRef(null);
  const reportError = useApiError(publicAccess);

  // Runs one action at a time and releases the loading state on failure.
  async function run(
    action,
    { id = "request", fallback = siteContent.apiErrors.action } = {},
  ) {
    if (pending !== null) return;
    setPending(id);
    dismissError.current?.();
    dismissError.current = null;
    try {
      await action();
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
