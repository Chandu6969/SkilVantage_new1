"use client";

import { X } from "lucide-react";
import { useRef } from "react";

/**
 * A search input with a clear (×) button that appears once something is typed.
 * Esc also clears. Focus returns to the box so you can type the next search straight away.
 */
export function SearchField({
  value,
  onChange,
  placeholder,
  className,
  label,
  leading,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Classes for the input itself (size, colours). */
  className: string;
  /** Accessible name when there's no visible label. */
  label?: string;
  /** Optional icon shown on the left. */
  leading?: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange("");
    input.current?.focus();
  };
  return (
    <span className="relative block">
      {leading}
      <input
        ref={input}
        type="text"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onChange("");
          }
        }}
        placeholder={placeholder}
        className={`${className} pr-9`}
      />
      {value ? (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          title="Clear search"
          className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full opacity-70 transition hover:bg-current/15 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </span>
  );
}
