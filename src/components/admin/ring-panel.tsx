"use client";

import { useState } from "react";
import { useCountUp, useReveal } from "@/components/admin/overview-charts";

export type PanelSlice = { label: string; value: number; color: string };

const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
const track = "color-mix(in srgb, currentColor 9%, transparent)";

function share(value: number, total: number) {
  return total ? Math.round((value / total) * 100) : 0;
}

/**
 * Doughnut with a linked legend: slices sweep in one after another when the
 * chart comes into view, the centre counts up, and hovering a slice or a
 * legend row highlights the pair and shows that slice in the centre.
 */
export function RingPanel({
  slices,
  center,
  sub,
  format = (value) => String(value),
  centerFormat,
  stack = false,
}: {
  slices: PanelSlice[];
  /** Number shown in the centre; counts up. Defaults to the total. */
  center?: number;
  /** Small word under the centre number, e.g. "people". */
  sub?: string;
  format?: (value: number) => string;
  /** How to print the centre number, e.g. as a percentage. */
  centerFormat?: (value: number) => string;
  /** Put the legend under the ring instead of beside it. */
  stack?: boolean;
}) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const headline = center ?? total;
  const counted = useCountUp(headline, shown, still, 800);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const active = slices.filter((slice) => slice.value > 0);
  const gap = active.length > 1 ? 3 : 0;
  let offset = 0;
  const arcs = active.map((slice, index) => {
    const length = Math.max(4, (slice.value / total) * circumference - gap);
    const arc = { ...slice, length, offset, index };
    offset += length + gap;
    return arc;
  });
  const focus = hover ? slices.find((slice) => slice.label === hover) : undefined;
  const centerText = (centerFormat ?? (center === undefined ? format : String))(counted);
  return (
    <div ref={ref} className={`grid items-center gap-4 ${stack ? "" : "sm:grid-cols-[156px_1fr]"}`}>
      <div className="relative mx-auto grid size-[156px] place-items-center">
        <svg viewBox="0 0 150 150" className="col-start-1 row-start-1 size-[156px] -rotate-90" role="img" aria-label={slices.map((slice) => `${slice.label} ${format(slice.value)}`).join(", ")}>
          <circle cx="75" cy="75" r={radius} fill="none" stroke={track} strokeWidth="15" />
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={hover === arc.label ? 20 : 15}
              strokeDasharray={`${shown ? arc.length : 0} ${circumference}`}
              strokeDashoffset={-arc.offset}
              opacity={hover && hover !== arc.label ? 0.3 : 1}
              onMouseEnter={() => setHover(arc.label)}
              onMouseLeave={() => setHover(null)}
              style={{
                cursor: "pointer",
                transition: still ? "none" : `stroke-dasharray 620ms ${ease} ${arc.index * 200}ms, stroke-width 180ms ease, opacity 180ms ease`,
              }}
            />
          ))}
        </svg>
        <div className="pointer-events-none col-start-1 row-start-1 px-7 text-center">
          {focus ? (
            <>
              <p className="text-[0.62rem] font-semibold tracking-[0.06em] uppercase opacity-70">{focus.label}</p>
              <p className="text-lg leading-6 font-semibold tabular-nums">{format(focus.value)}</p>
              <p className="text-[0.68rem] opacity-70">{share(focus.value, total)}%</p>
            </>
          ) : (
            <>
              <p className="text-2xl leading-7 font-semibold tabular-nums">{centerText}</p>
              {sub ? <p className="text-[0.68rem] opacity-70">{sub}</p> : null}
            </>
          )}
        </div>
      </div>
      <ul className="grid gap-1">
        {slices.map((slice) => (
          <li
            key={slice.label}
            onMouseEnter={() => setHover(slice.value > 0 ? slice.label : null)}
            onMouseLeave={() => setHover(null)}
            className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors"
            style={{ background: hover === slice.label ? track : "transparent", opacity: hover && hover !== slice.label ? 0.6 : 1 }}
          >
            <span className="flex min-w-0 items-center gap-2 font-medium">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: slice.color }} />
              <span className="truncate">{slice.label}</span>
            </span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold">{format(slice.value)}</span>
              <span className="opacity-60"> · {share(slice.value, total)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Progress of work through stages (e.g. pending → submitted → late submission):
 * a headline rate, one segmented bar that fills left to right, and the counts.
 */
export function StageBar({
  slices,
  doneLabel,
  done,
}: {
  slices: PanelSlice[];
  /** e.g. "handed in" */
  doneLabel: string;
  /** How many count as done for the headline rate. */
  done: number;
}) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const rate = share(done, total);
  const counted = useCountUp(rate, shown, still, 900);
  let left = 0;
  return (
    <div ref={ref}>
      <div className="flex items-end justify-between gap-3">
        {total ? (
          <p>
            <span className="text-4xl leading-none font-semibold tabular-nums">{counted}%</span>
            <span className="ml-2 text-sm opacity-75">{doneLabel}</span>
          </p>
        ) : (
          <p className="text-lg leading-9 font-semibold opacity-80">Nothing assigned yet</p>
        )}
        {total ? <p className="text-sm tabular-nums opacity-75">{done} of {total}</p> : null}
      </div>
      <div className="relative mt-3 h-3.5 overflow-hidden rounded-full" style={{ background: track }} role="img" aria-label={slices.map((slice) => `${slice.label} ${slice.value}`).join(", ")}>
        {slices.map((slice, index) => {
          const width = total ? (slice.value / total) * 100 : 0;
          const start = left;
          left += width;
          if (!width) return null;
          return (
            <div
              key={slice.label}
              onMouseEnter={() => setHover(slice.label)}
              onMouseLeave={() => setHover(null)}
              className="absolute inset-y-0"
              style={{
                left: `${start}%`,
                width: `${width}%`,
                background: slice.color,
                borderRight: start + width < 99.9 ? "2px solid white" : undefined,
                transformOrigin: "left",
                transform: `scaleX(${shown ? 1 : 0})`,
                opacity: hover && hover !== slice.label ? 0.35 : 1,
                transition: still ? "none" : `transform 600ms ${ease} ${index * 220}ms, opacity 180ms ease`,
              }}
            />
          );
        })}
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {slices.map((slice) => (
          <li
            key={slice.label}
            onMouseEnter={() => setHover(slice.label)}
            onMouseLeave={() => setHover(null)}
            className="rounded-xl px-3 py-2 transition-colors"
            style={{ background: hover === slice.label ? "color-mix(in srgb, currentColor 14%, transparent)" : track }}
          >
            <p className="flex items-center gap-1.5 text-xs font-medium opacity-80"><span className="size-2 rounded-full" style={{ background: slice.color }} />{slice.label}</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">{slice.value}</p>
            <p className="text-[0.68rem] tabular-nums opacity-60">{share(slice.value, total)}%</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Separate counts that don't add up to one whole (a person can join and pay):
 * one bar per measure, scaled to the largest, growing in on view.
 */
export function MeasureBars({ rows }: { rows: PanelSlice[] }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <div ref={ref} className="grid gap-3.5">
      {rows.map((row, index) => (
        <div key={row.label} className="group">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium"><span className="size-2.5 rounded-full" style={{ background: row.color }} />{row.label}</span>
            <span className="text-base font-semibold tabular-nums">{row.value}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full" style={{ background: track }}>
            <div
              className="h-full rounded-full group-hover:brightness-110"
              style={{
                width: `${shown ? (row.value ? Math.max(2, (row.value / max) * 100) : 0) : 0}%`,
                background: row.color,
                transition: still ? "none" : `width 750ms ${ease} ${index * 110}ms`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
