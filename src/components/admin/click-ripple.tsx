"use client";

import { useEffect } from "react";

// A soft ripple that spreads from the click point inside the button or link that was pressed.
export function ClickRipple() {
  useEffect(() => {
    const flag = window as Window & { __svDeskRipple?: boolean };
    if (flag.__svDeskRipple) return;
    flag.__svDeskRipple = true;

    function onDown(event: PointerEvent) {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.(".desk")) return;
      if (target.closest("input, textarea, select, option, .print-sheet table")) return;
      const host = target.closest<HTMLElement>("button:not(:disabled), a, summary, [role='button']");
      if (!host) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const box = host.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      const size = 2 * Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
      const ripple = document.createElement("span");
      ripple.className = "desk-ripple";
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${x - size / 2}px`;
      ripple.style.top = `${y - size / 2}px`;

      if (getComputedStyle(host).position === "static") host.classList.add("desk-ripple-place");
      host.classList.add("desk-ripple-host");
      host.appendChild(ripple);
      window.setTimeout(() => {
        ripple.remove();
        if (!host.querySelector(".desk-ripple")) host.classList.remove("desk-ripple-host", "desk-ripple-place");
      }, 550);
    }

    document.addEventListener("pointerdown", onDown, true);
  }, []);
  return null;
}
