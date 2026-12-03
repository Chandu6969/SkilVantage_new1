"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export type ChartSlice = { label: string; value: number; color: string };
export type MonthPoint = { key: string; label: string; fees: number; teacher: number; present: number; marked: number };

export const FEE_COLORS = { cash: "#10b981", bank: "#3b82f6", upi: "#ea580c" } as const;
const FEES = "#0d9488";
const TEACHER = "#8b5cf6";

function rupees(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function compact(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value >= 1000000 ? 0 : 1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  return `₹${value}`;
}

function prefersStill() {
  return typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

/**
 * True once the chart is on screen while the browser tab is visible.
 * Plays once each time the page is opened; background data refreshes don't replay it.
 */
export function useReveal<T extends Element>(): [RefObject<T | null>, boolean, boolean] {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (prefersStill()) {
      setStill(true);
      setShown(true);
      return;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    let inView = false;
    let timer = 0;
    const tryShow = () => {
      if (inView && document.visibilityState === "visible") {
        timer = window.setTimeout(() => setShown(true), 60);
        cleanup();
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        tryShow();
      },
      { threshold: 0.35 },
    );
    const cleanup = () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", tryShow);
    };
    observer.observe(node);
    document.addEventListener("visibilitychange", tryShow);
    return () => {
      cleanup();
      window.clearTimeout(timer);
    };
  }, []);
  return [ref, shown, still];
}

export function useCountUp(target: number, run: boolean, still: boolean, duration = 900) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (!run) return;
    if (still) {
      from.current = target;
      setValue(target);
      return;
    }
    // Count from wherever the number is now, so later data changes glide instead of restarting at 0.
    const begin = from.current;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(begin + (target - begin) * eased);
      from.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, run, still, duration]);
  return value;
}

const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

/* ---------- Doughnut: how fees were paid ---------- */

export function FeeDoughnut({ slices, total, count }: { slices: ChartSlice[]; total: number; count: number }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const [hover, setHover] = useState<string | null>(null);
  const shownTotal = useCountUp(total, shown, still);
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const active = slices.filter((slice) => slice.value > 0);
  const sum = active.reduce((acc, slice) => acc + slice.value, 0);
  const gap = active.length > 1 ? 3 : 0;
  let offset = 0;
  const arcs = active.map((slice, index) => {
    const length = Math.max(4, (slice.value / sum) * circumference - gap);
    const arc = { ...slice, length, offset, index };
    offset += length + gap;
    return arc;
  });
  const focus = hover ? active.find((slice) => slice.label === hover) : undefined;
  return (
    <div ref={ref} className="mt-4 grid items-center gap-5 sm:grid-cols-[184px_1fr]">
      <div className="relative mx-auto grid size-[184px] place-items-center">
        <svg viewBox="0 0 160 160" className="col-start-1 row-start-1 size-[184px] -rotate-90" role="img" aria-label={`Fees collected by payment mode, total ${rupees(total)}`}>
          <circle cx="80" cy="80" r={radius} fill="none" stroke="var(--dash-track)" strokeWidth="16" />
          {arcs.map((arc) => (
            <circle
              key={arc.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={hover === arc.label ? 21 : 16}
              strokeLinecap="butt"
              strokeDasharray={`${shown ? arc.length : 0} ${circumference}`}
              strokeDashoffset={-arc.offset}
              opacity={hover && hover !== arc.label ? 0.35 : 1}
              onMouseEnter={() => setHover(arc.label)}
              onMouseLeave={() => setHover(null)}
              style={{
                cursor: "pointer",
                transition: still
                  ? "none"
                  : `stroke-dasharray 650ms ${ease} ${arc.index * 220}ms, stroke-width 180ms ease, opacity 180ms ease`,
              }}
            />
          ))}
        </svg>
        <div className="pointer-events-none col-start-1 row-start-1 px-8 text-center">
          <p className="dash-muted text-[0.62rem] font-semibold tracking-[0.08em] uppercase">{focus ? focus.label : "Collected"}</p>
          <p className="mt-0.5 text-lg leading-6 font-semibold tabular-nums">{focus ? rupees(focus.value) : rupees(shownTotal)}</p>
          <p className="dash-soft text-[0.68rem]">{focus ? `${Math.round((focus.value / sum) * 100)}% of fees` : `${count} payments`}</p>
        </div>
      </div>
      <ul className="grid gap-1.5">
        {slices.map((slice) => {
          const share = sum ? Math.round((slice.value / sum) * 100) : 0;
          return (
            <li
              key={slice.label}
              onMouseEnter={() => setHover(slice.value > 0 ? slice.label : null)}
              onMouseLeave={() => setHover(null)}
              className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-sm transition-colors"
              style={{ background: hover === slice.label ? "color-mix(in srgb, var(--dash-track) 80%, transparent)" : "transparent" }}
            >
              <span className="flex items-center gap-2 font-medium">
                <span className="size-3 rounded-full" style={{ background: slice.color }} />
                {slice.label}
              </span>
              <span className="tabular-nums"><span className="font-semibold">{rupees(slice.value)}</span><span className="dash-muted"> · {share}%</span></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Progress: teacher pay settled ---------- */

export function TeacherProgress({ paid, due }: { paid: number; due: number }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const total = paid + due;
  const share = total ? Math.round((paid / total) * 100) : 0;
  return (
    <div ref={ref} className="mt-5 border-t border-[var(--dash-line)] pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-semibold">Teacher pay</p>
        <p className="tabular-nums"><span className="font-semibold">{rupees(paid)}</span><span className="dash-muted"> paid of {rupees(total)}</span></p>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full" style={{ background: "var(--dash-track)" }} role="progressbar" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-label="Teacher pay settled">
        <div
          className="h-full rounded-full"
          style={{ width: `${shown ? share : 0}%`, background: TEACHER, transition: still ? "none" : `width 900ms ${ease} 150ms` }}
        />
      </div>
      <p className="dash-soft mt-1.5 text-xs">{share}% settled · {rupees(due)} still to pay</p>
    </div>
  );
}

/* ---------- Horizontal bars: course registrations ---------- */

export function CourseBars({ items }: { items: { label: string; value: number }[] }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map((item) => item.value));
  return (
    <div ref={ref} className="mt-4 grid gap-3">
      {sorted.map((item, index) => (
        <div key={item.label} className="group">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{item.label}</span>
            <span className="font-semibold tabular-nums">{item.value}</span>
          </div>
          <div className="mt-1 h-2.5 rounded-full" style={{ background: "var(--dash-track)" }}>
            <div
              className="h-full rounded-full transition-[filter] group-hover:brightness-110"
              style={{
                width: `${shown ? Math.max(item.value ? 2 : 0, (item.value / max) * 100) : 0}%`,
                background: FEES,
                transition: still ? "none" : `width 800ms ${ease} ${index * 90}ms`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Columns: fees vs teacher pay by month ---------- */

function niceMax(value: number) {
  if (value <= 0) return 1000;
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const unit = [1, 2, 2.5, 5, 10].map((step) => step * power).find((step) => step * 4 >= value) ?? power * 10;
  return unit * 4;
}

export function MonthColumns({ months }: { months: MonthPoint[] }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...months.flatMap((month) => [month.fees, month.teacher])));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((part) => top * part);
  const width = 560;
  const height = 220;
  const left = 44;
  const bottom = 26;
  const plotW = width - left - 8;
  const plotH = height - bottom - 10;
  const slot = plotW / Math.max(1, months.length);
  const bar = Math.min(22, slot / 3.4);
  const focus = hover !== null ? months[hover] : undefined;
  return (
    <div ref={ref} className="relative mt-3">
      <div className="mb-2 flex min-h-[3.25rem] flex-wrap items-start gap-4 text-xs">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: FEES }} />Fees collected</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: TEACHER }} />Teacher pay</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Fees collected and teacher pay for each of the last six months">
        {ticks.map((tick) => {
          const y = 10 + plotH - (tick / top) * plotH;
          return (
            <g key={tick}>
              <line x1={left} x2={width - 8} y1={y} y2={y} stroke="var(--dash-line)" strokeWidth="1" opacity={tick === 0 ? 1 : 0.7} />
              <text x={left - 6} y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--dash-soft)">{compact(tick)}</text>
            </g>
          );
        })}
        {months.map((month, index) => {
          const x = left + slot * index + slot / 2;
          const base = 10 + plotH;
          const feeH = (month.fees / top) * plotH;
          const payH = (month.teacher / top) * plotH;
          const bars = [
            { h: feeH, x: x - bar - 1, color: FEES, delay: index * 80 },
            { h: payH, x: x + 1, color: TEACHER, delay: index * 80 + 60 },
          ];
          return (
            <g key={month.key} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)} style={{ cursor: "default" }}>
              <rect x={left + slot * index} y={10} width={slot} height={plotH} fill={hover === index ? "var(--dash-track)" : "transparent"} opacity="0.7" />
              {bars.map((item) => (
                <path
                  key={item.color}
                  d={columnPath(item.x, base, bar, item.h)}
                  fill={item.color}
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "bottom",
                    transform: `scaleY(${shown ? 1 : 0})`,
                    transition: still ? "none" : `transform 700ms ${ease} ${item.delay}ms`,
                  }}
                />
              ))}
              <text x={x} y={height - 8} textAnchor="middle" fontSize="10.5" fill="var(--dash-muted)">{month.label}</text>
            </g>
          );
        })}
      </svg>
      {focus ? (
        <div className="pointer-events-none absolute -top-2 right-0 rounded-xl border border-[var(--dash-line)] px-3 py-2 text-xs shadow-lg" style={{ background: "var(--dash-hole)" }}>
          <p className="font-semibold">{focus.label}</p>
          <p className="mt-1 flex items-center gap-1.5 tabular-nums"><span className="size-2 rounded-sm" style={{ background: FEES }} />Fees {rupees(focus.fees)}</p>
          <p className="flex items-center gap-1.5 tabular-nums"><span className="size-2 rounded-sm" style={{ background: TEACHER }} />Teacher pay {rupees(focus.teacher)}</p>
        </div>
      ) : null}
    </div>
  );
}

function columnPath(x: number, base: number, width: number, height: number) {
  if (height <= 0) return "";
  const r = Math.min(4, height, width / 2);
  const top = base - height;
  return `M ${x} ${base} V ${top + r} Q ${x} ${top} ${x + r} ${top} H ${x + width - r} Q ${x + width} ${top} ${x + width} ${top + r} V ${base} Z`;
}

/* ---------- Line: attendance % by month ---------- */

export function AttendanceLine({ months }: { months: MonthPoint[] }) {
  const [ref, shown, still] = useReveal<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = 560;
  const height = 220;
  const left = 40;
  const bottom = 26;
  const plotW = width - left - 16;
  const plotH = height - bottom - 14;
  const step = months.length > 1 ? plotW / (months.length - 1) : 0;
  const points = months.map((month, index) => ({
    ...month,
    rate: month.marked ? Math.round((month.present / month.marked) * 100) : null,
    x: left + (months.length > 1 ? step * index : plotW / 2),
  }));
  const yOf = (rate: number) => 14 + plotH - (rate / 100) * plotH;
  const drawn = points.filter((point) => point.rate !== null);
  const line = drawn.map((point, index) => `${index ? "L" : "M"} ${point.x} ${yOf(point.rate!)}`).join(" ");
  const focus = hover !== null ? points[hover] : undefined;
  const latest = drawn.at(-1);
  return (
    <div ref={ref} className="relative mt-3">
      <p className="mb-2 min-h-[3.25rem] text-xs">
        <span className="dash-muted">Latest month </span>
        <span className="font-semibold">{latest ? `${latest.rate}% present` : "No attendance marked yet"}</span>
      </p>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Attendance rate for each of the last six months">
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - 16} y1={yOf(tick)} y2={yOf(tick)} stroke="var(--dash-line)" strokeWidth="1" opacity={tick === 0 ? 1 : 0.7} />
            <text x={left - 6} y={yOf(tick) + 3.5} textAnchor="end" fontSize="10" fill="var(--dash-soft)">{tick}%</text>
          </g>
        ))}
        {focus ? <line x1={focus.x} x2={focus.x} y1={14} y2={14 + plotH} stroke="var(--dash-soft)" strokeWidth="1" strokeDasharray="3 3" /> : null}
        {line ? (
          <path
            d={line}
            fill="none"
            stroke={FEES}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={shown ? 0 : 1}
            style={{ transition: still ? "none" : `stroke-dashoffset 1100ms ${ease}` }}
          />
        ) : null}
        {drawn.map((point, index) => (
          <circle
            key={point.key}
            cx={point.x}
            cy={yOf(point.rate!)}
            r={hover !== null && points[hover]?.key === point.key ? 5.5 : 4}
            fill={FEES}
            stroke="var(--dash-hole)"
            strokeWidth="2"
            style={{ opacity: shown ? 1 : 0, transition: still ? "none" : `opacity 300ms ease ${250 + index * 150}ms, r 150ms ease` }}
          />
        ))}
        {points.map((point, index) => (
          <g key={point.key}>
            <text x={point.x} y={height - 8} textAnchor="middle" fontSize="10.5" fill="var(--dash-muted)">{point.label}</text>
            <rect
              x={point.x - (step || plotW) / 2}
              y={0}
              width={step || plotW}
              height={height}
              fill="transparent"
              onMouseEnter={() => setHover(index)}
              onMouseLeave={() => setHover(null)}
            />
          </g>
        ))}
      </svg>
      {focus ? (
        <div className="pointer-events-none absolute -top-2 right-0 rounded-xl border border-[var(--dash-line)] px-3 py-2 text-xs shadow-lg" style={{ background: "var(--dash-hole)" }}>
          <p className="font-semibold">{focus.label}</p>
          <p className="mt-1 tabular-nums">{focus.rate === null ? "No classes marked" : `${focus.rate}% present`}</p>
          {focus.marked ? <p className="dash-soft tabular-nums">{focus.present} of {focus.marked} marks</p> : null}
        </div>
      ) : null}
    </div>
  );
}
