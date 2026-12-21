import { createContext, useCallback, useContext } from "react";

export const NoticeContext = createContext(null);

// Shows a failure notice, optionally carrying it to a destination route.
export function useErrorNotice() {
  return useContext(NoticeContext);
}

// Shows a confirmation without changing the current page layout.
export function useSuccessNotice() {
  const showNotice = useContext(NoticeContext);
  return useCallback(
    (message) => showNotice(message, undefined, "success"),
    [showNotice],
  );
}
