// Gives account and team portraits the same initials and ring treatment.
export default function InitialsAvatar({ initials, className = "size-28" }) {
  return (
    <div
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center ${className}`}
    >
      <span className="pointer-events-none absolute inset-0.5 rounded-full border border-dashed border-accent/35 motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-110" />
      <span className="grid size-[68%] place-items-center rounded-full border border-accent/25 bg-accent/10 text-2xl font-semibold text-accent">
        {initials}
      </span>
    </div>
  );
}
