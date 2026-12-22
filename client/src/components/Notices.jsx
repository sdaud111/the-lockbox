import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { PiCheckCircleDuotone, PiInfoDuotone } from "react-icons/pi";
import { siteContent } from "../config/siteContent";
import { NoticeContext } from "../context/useNotice";
import Button from "./Button";

const { notices: copy } = siteContent;

// Shows the result of an action in a themed, centered dialog.
function NoticeDialog({ notice, onClose }) {
  const dialog = useRef(null);
  const heading = useId();
  const description = useId();
  const success = notice.tone === "success";
  const Icon = success ? PiCheckCircleDuotone : PiInfoDuotone;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby={heading}
      aria-describedby={description}
      className="workspace-dialog h-fit max-w-md"
    >
      <div className="grid gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
            <Icon aria-hidden="true" className="size-6" />
          </span>
          <h2 id={heading} className="type-card-title text-accent">
            {notice.heading ?? (success ? copy.confirmation : copy.information)}
          </h2>
        </div>
        <p
          id={description}
          role={success ? "status" : "alert"}
          className="type-card-copy wrap-anywhere"
        >
          {notice.message}
        </p>
        <div className="mt-2 flex justify-end border-t border-foreground/10 pt-4">
          <Button compact onClick={() => dialog.current.close()}>
            {copy.dismiss}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

// Keeps the latest message visible above the current page.
export default function Notices({ children }) {
  const { pathname } = useLocation();
  const [noticePath, setNoticePath] = useState(pathname);
  const [notice, setNotice] = useState(null);
  const nextId = useRef(0);

  if (noticePath !== pathname) {
    setNoticePath(pathname);
    setNotice((previous) =>
      previous?.destination === pathname ? previous : null,
    );
  }

  const dismiss = useCallback((id) => {
    setNotice((previous) => (previous?.id === id ? null : previous));
  }, []);

  const show = useCallback(
    (message, destination, tone = "error", heading) => {
      const notice = {
        message,
        destination,
        tone,
        heading,
        id: nextId.current++,
      };
      setNotice(notice);
      return () => dismiss(notice.id);
    },
    [dismiss],
  );

  return (
    <NoticeContext.Provider value={show}>
      {children}
      {notice &&
        createPortal(
          <NoticeDialog notice={notice} onClose={() => dismiss(notice.id)} />,
          document.body,
        )}
    </NoticeContext.Provider>
  );
}
