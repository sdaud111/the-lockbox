import { useCallback, useContext, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { FiX } from "react-icons/fi";
import { PiCheckCircleDuotone, PiInfoDuotone } from "react-icons/pi";
import { siteContent } from "../config/siteContent";
import { NoticeContext } from "../context/useNotice";

const { notices: copy } = siteContent;

// Keeps a short stack of dismissible notices above the pages that raise them.
export default function Notices({ children, target }) {
  const { pathname } = useLocation();
  const showParentNotice = useContext(NoticeContext);
  const [noticePath, setNoticePath] = useState(pathname);
  const [notices, setNotices] = useState([]);
  const nextId = useRef(0);

  if (noticePath !== pathname) {
    setNoticePath(pathname);
    setNotices((previous) =>
      previous.filter((notice) => notice.destination === pathname),
    );
  }

  const dismiss = useCallback((id) => {
    setNotices((previous) => previous.filter((notice) => notice.id !== id));
  }, []);

  const show = useCallback(
    (message, destination, tone = "error") => {
      if (destination && showParentNotice)
        return showParentNotice(message, destination, tone);

      const notice = { message, destination, tone, id: nextId.current++ };
      setNotices((previous) =>
        [...previous.filter((item) => item.message !== message), notice].slice(
          target ? -1 : -3,
        ),
      );
      return () => dismiss(notice.id);
    },
    [dismiss, showParentNotice, target],
  );

  return (
    <NoticeContext.Provider value={show}>
      {children}
      {notices.length > 0 &&
        createPortal(
          <div
            aria-label={copy.heading}
            className={`${target ? "absolute" : "fixed"} pointer-events-none right-3 bottom-4 left-3 z-70 grid gap-2.5 sm:right-6 sm:bottom-6 sm:left-auto sm:w-96`}
          >
            {notices.map(({ message, id, tone }) => (
              <div
                key={id}
                className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-accent/25 bg-panel p-3.5 shadow-xl shadow-overlay/15"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-xl text-accent">
                  {tone === "success" ? (
                    <PiCheckCircleDuotone aria-hidden="true" />
                  ) : (
                    <PiInfoDuotone aria-hidden="true" />
                  )}
                </span>
                <p
                  role={tone === "success" ? "status" : "alert"}
                  className="min-w-0 flex-1 self-center text-sm leading-relaxed text-muted wrap-anywhere"
                >
                  {message}
                </p>
                <button
                  type="button"
                  aria-label={copy.dismiss}
                  onClick={() => dismiss(id)}
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-accent/10 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <FiX aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>,
          target ?? document.body,
        )}
    </NoticeContext.Provider>
  );
}
