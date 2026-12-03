import type { ClassDayStatus } from "@/lib/types";

/** Every mark a class day can carry. */
export const DAY_STATUSES: readonly ClassDayStatus[] = ["present", "absent", "leave", "late", "holiday", "cancelled", "noclass"];

/** Whole-day marks: no class happened, so they never count for or against attendance %. */
export const OFF_DAY_STATUSES = ["holiday", "cancelled", "noclass"] as const;
export type OffDayStatus = (typeof OFF_DAY_STATUSES)[number];

export const OFF_DAY_LABEL: Record<OffDayStatus, string> = {
  holiday: "Holiday",
  cancelled: "Class cancelled",
  noclass: "No class",
};

/** Short code used in grids, registers and PDFs. */
export const DAY_CODE: Record<ClassDayStatus, string> = {
  present: "P",
  absent: "A",
  leave: "L",
  late: "LJ",
  holiday: "H",
  cancelled: "CC",
  noclass: "NC",
};

export function isDayStatus(value: unknown): value is ClassDayStatus {
  return typeof value === "string" && (DAY_STATUSES as readonly string[]).includes(value);
}

export function isOffDay(status: string | undefined | null): status is OffDayStatus {
  return status === "holiday" || status === "cancelled" || status === "noclass";
}
