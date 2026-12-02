"use client";

import { useEffect, useState } from "react";

/**
 * Types a figure in once, then leaves it showing in a flowing blue-to-purple gradient with a blinking cursor.
 * Screen readers get the full figure straight away, and the typing is skipped for reduced motion.
 */
export function TypedAmount({ text, className = "" }: { text: string; className?: string }) {
  const [shown, setShown] = useState("");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(text);
      return;
    }
    let count = 0;
    setShown("");
    const timer = window.setInterval(() => {
      count += 1;
      setShown(text.slice(0, count));
      if (count >= text.length) window.clearInterval(timer);
    }, 80);
    return () => window.clearInterval(timer);
  }, [text]);

  return (
    <p className={`typed-amount ${className}`} aria-label={text}>
      <span className="typed-amount__text" aria-hidden="true">{shown || " "}</span>
      <span className="typed-amount__cursor" aria-hidden="true">|</span>
    </p>
  );
}
