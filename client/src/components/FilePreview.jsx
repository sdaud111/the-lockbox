import { useEffect, useRef } from "react";

// Displays an image blob or renders plain text without interpreting markup.
export default function FilePreview({ name, text, blob, onError }) {
  const media = useRef(null);

  useEffect(() => {
    if (!blob || !media.current) return;
    const url = URL.createObjectURL(blob);
    media.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  if (text !== undefined) {
    return (
      <pre className="max-h-88 overflow-auto whitespace-pre-wrap wrap-anywhere rounded-lg bg-field p-4 text-sm">
        {text}
      </pre>
    );
  }
  return (
    <img
      ref={media}
      alt={name}
      onError={onError}
      className="max-h-96 max-w-full rounded-lg object-contain"
    />
  );
}
