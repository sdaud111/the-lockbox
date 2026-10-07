export default function MenuItem({ label, href, active = false }) {
  return (
    <a
      href={href}
      aria-current={active ? "location" : undefined}
      className="group flex cursor-pointer items-center justify-center rounded-xl px-4 py-2"
    >
      <span className="relative whitespace-nowrap">
        {label}

        <span
          aria-hidden="true"
          className={`
            absolute left-0 top-full mt-0 h-1 w-full rounded-full
            transition-colors duration-500 ease-linear
            group-hover:bg-[#0d5d56]
            group-focus-visible:bg-[#0d5d56]
            ${active ? "bg-[#0d5d56]" : "bg-[#ffffff40]"}
          `}
        />
      </span>
    </a>
  );
}