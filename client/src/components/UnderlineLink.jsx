import { FaChevronRight } from "react-icons/fa";

export default function UnderlineLink({
  label,
  href,
  active = false,
  variant = "footer",
  showArrow = false,
}) {
  const isMenu = variant === "menu";

  return (
    <a
      href={href}
      aria-current={active ? "location" : undefined}
      className={`
        group inline-flex w-fit cursor-pointer items-center
        gap-3 text-lg text-white
        ${
          isMenu
            ? "justify-center rounded-xl px-4 py-2"
            : "py-1"
        }
      `}
    >
      {showArrow && (
        <FaChevronRight
          aria-hidden="true"
          className="shrink-0 text-xl"
        />
      )}

      <span
        className={`relative ${
          isMenu ? "whitespace-nowrap" : "pb-2"
        }`}
      >
        {label}

        <span
          aria-hidden="true"
          className={`
            absolute left-0 w-full rounded-full
            transition-colors duration-500 ease-linear
            group-hover:bg-[#0d5d56]
            group-focus-visible:bg-[#0d5d56]
            ${
              isMenu
                ? "top-full mt-0 h-1"
                : "bottom-0 h-0.5"
            }
            ${active ? "bg-[#0d5d56]" : "bg-[#ffffff40]"}
          `}
        />
      </span>
    </a>
  );
}