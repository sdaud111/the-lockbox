import { useState } from "react";
import { FiCopy } from "react-icons/fi";
import Button from "./Button";
import { siteContent } from "../config/siteContent";
import { useErrorNotice, useSuccessNotice } from "../context/useNotice";

// Copies the visible value and shows feedback above the current page or dialog.
export default function CopyButton({ value, children, withinDialog = false }) {
  const [dialogNotice, setDialogNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const showError = useErrorNotice();
  const showSuccess = useSuccessNotice();

  // Writes the value only when the user requests it.
  async function copy() {
    if (loading) return;
    setLoading(true);
    setDialogNotice(null);
    try {
      await navigator.clipboard.writeText(value);
      const message = siteContent.files.copied;
      if (withinDialog) setDialogNotice({ message, role: "status" });
      else showSuccess(message);
    } catch {
      const message = siteContent.apiErrors.clipboard;
      if (withinDialog) setDialogNotice({ message, role: "alert" });
      else showError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative w-fit">
      <Button
        compact
        variant="plain"
        icon={<FiCopy />}
        onClick={copy}
        loading={loading}
      >
        {children}
      </Button>
      {dialogNotice && (
        <p
          role={dialogNotice.role}
          className="absolute bottom-full left-0 z-10 mb-2 w-max max-w-[min(16rem,70vw)] rounded-xl border border-accent/25 bg-panel px-3 py-2 text-sm text-muted shadow-lg"
        >
          {dialogNotice.message}
        </p>
      )}
    </div>
  );
}
