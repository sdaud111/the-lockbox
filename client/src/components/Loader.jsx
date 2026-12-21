import { FiLoader } from "react-icons/fi";

// Announces loading while keeping the visible feedback to a spinner.
export default function Loader({ label, centered = false }) {
  return (
    <span
      role="status"
      className={
        centered
          ? "grid min-h-36 place-items-center"
          : "inline-flex items-center"
      }
    >
      <FiLoader
        aria-hidden="true"
        className="size-6 text-accent motion-safe:animate-spin"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
