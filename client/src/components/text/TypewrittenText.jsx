import { useEffect, useState } from "react";
import NormalText from "./NormalText";

const typingInterval = 22;

// Reveals the text without moving the surrounding content or repeating it to screen readers.
export default function TypewrittenText({ text }) {
  const [visibleLength, setVisibleLength] = useState(0);

  useEffect(() => {
    if (
      !text ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return;
    }

    let length = 0;
    const timer = window.setInterval(() => {
      length += 1;
      setVisibleLength(length);
      if (length === text.length) window.clearInterval(timer);
    }, typingInterval);

    return () => window.clearInterval(timer);
  }, [text]);

  const typing = visibleLength < text.length;

  return (
    <NormalText>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="hidden motion-reduce:inline">
        {text}
      </span>
      <span aria-hidden="true" className="motion-reduce:hidden">
        <span
          className={
            typing
              ? "after:absolute after:text-accent after:content-['▍']"
              : undefined
          }
        >
          {text.slice(0, visibleLength)}
        </span>
        <span className="invisible">{text.slice(visibleLength)}</span>
      </span>
    </NormalText>
  );
}
