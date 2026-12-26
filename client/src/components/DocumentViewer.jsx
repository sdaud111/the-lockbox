import { useEffect, useEffectEvent, useState } from "react";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import viewerStyles from "@files-preview-app/preview-file/styles.css?inline";
import { siteContent } from "../config/siteContent";
import Loader from "./Loader";

const { files: copy } = siteContent;

const frameDocument = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src blob: data:; font-src blob: data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"></head><body></body></html>`;

const renderers = {
  ".pdf": "pdfPlugin",
  ".docx": "docxPlugin",
  ".xlsx": "excelPlugin",
  ".txt": "codePlugin",
  ".csv": "csvPlugin",
  ".jpeg": "mediaPlugin",
  ".png": "mediaPlugin",
  ".webp": "mediaPlugin",
  ".gif": "mediaPlugin",
};

const canvasExtensions = new Set([".pdf"]);

// Uses a script-disabled iframe for HTML renderers (including PPTX) and a host div for canvas-based PDF.
export default function DocumentViewer({ blob, file, extension, onError }) {
  const [frame, setFrame] = useState(null);
  const [host, setHost] = useState(null);
  const [ready, setReady] = useState(false);
  const reportError = useEffectEvent(onError);
  const isCanvas = canvasExtensions.has(extension);

  useEffect(() => {
    const listenerTarget = isCanvas ? host : frame;
    if (!listenerTarget) return;
    let active = true;
    let viewer;
    const root = document.documentElement;
    const ownerDoc = isCanvas ? document : frame;
    const container = isCanvas ? host : frame.body;
    const stylesheet = ownerDoc.createElement("style");
    if (isCanvas) {
      stylesheet.textContent = `${viewerStyles}
.fp-viewer { --fp-accent: var(--site-accent); }`;
    } else {
      const accent = getComputedStyle(root).getPropertyValue("--site-accent");
      frame.documentElement.style.setProperty(
        "--lockbox-preview-accent",
        accent,
      );
      stylesheet.textContent = `${viewerStyles}
html, body { height: 100%; margin: 0; }
.fp-viewer { --fp-accent: var(--lockbox-preview-accent); }`;
    }
    ownerDoc.head.append(stylesheet);

    // Keep document links from navigating the embedded viewer.
    function blockNavigation(event) {
      if (event.target.closest?.("a")) event.preventDefault();
    }
    listenerTarget.addEventListener("click", blockNavigation, true);
    listenerTarget.addEventListener("auxclick", blockNavigation, true);

    // Loads the renderers only after the preview opens.
    async function render() {
      try {
        window.__PDF_WORKER_SRC__ = pdfWorker;
        const preview = await import("@files-preview-app/preview-file");
        if (!active) return;
        viewer = new preview.FilePreviewViewer({ autoRegisterDefaults: false });
        if (extension === ".pptx") {
          const { pptxPreviewPlugin } =
            await import("../utils/pptxPreviewPlugin");
          if (!active) return;
          viewer.registerPlugin(pptxPreviewPlugin());
        } else {
          viewer.registerPlugin(preview[renderers[extension]]());
        }
        await viewer.preview(container, blob, {
          metadata: {
            extension,
            mimeType: file.mimeType,
            name: file.originalName,
          },
          theme: root.classList.contains("dark") ? "dark" : "light",
          showFileName: false,
          toolbar: {
            download: false,
            print: false,
            openWindow: false,
            copy: false,
          },
        });
        if (active) setReady(true);
      } catch (error) {
        if (!active) return;
        if (error?.name === "PasswordException") {
          reportError(copy.previewPassword);
        } else {
          reportError(
            extension === ".pdf" ? copy.previewPdfError : copy.previewError,
          );
        }
      }
    }

    void render();
    return () => {
      active = false;
      viewer?.destroy();
      stylesheet.remove();
      listenerTarget.removeEventListener("click", blockNavigation, true);
      listenerTarget.removeEventListener("auxclick", blockNavigation, true);
    };
  }, [
    isCanvas,
    host,
    frame,
    blob,
    extension,
    file.mimeType,
    file.originalName,
  ]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-foreground/10 bg-field">
      {!ready && (
        <div className="absolute inset-0 grid place-items-center">
          <Loader label={siteContent.files.loading} />
        </div>
      )}
      {isCanvas ? (
        <div
          ref={setHost}
          role="region"
          aria-label={siteContent.files.preview}
          className={`h-[72dvh] min-h-80 w-full ${ready ? "" : "invisible"}`}
        />
      ) : (
        <iframe
          title={siteContent.files.preview}
          sandbox="allow-same-origin"
          srcDoc={frameDocument}
          referrerPolicy="no-referrer"
          onLoad={(event) => setFrame(event.currentTarget.contentDocument)}
          className={`block h-[72dvh] min-h-80 w-full ${ready ? "" : "invisible"}`}
        />
      )}
    </div>
  );
}
