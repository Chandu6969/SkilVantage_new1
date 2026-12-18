/**
 * Default file names for printed / saved reports, e.g. "Attendance Report 06 Dec, 2026".
 * The browser's "Save as PDF" uses the page title as the file name, so the print page
 * sets its title to this.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 2026-12-06 → "06 Dec, 2026" */
export function reportDay(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]}, ${year}`;
}

/** 2026-12 → "Dec 2026" */
export function reportMonth(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return `${MONTHS[month - 1]} ${year}`;
}

/** Characters Windows and macOS don't allow in file names. */
function clean(text: string) {
  return text.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
}

export type ReportNameInput = {
  section: "attendance" | "assignments" | "teachers" | "person" | "cash" | "fees";
  date: string;
  month?: string;
  span?: string;
  batchName?: string;
  personName?: string;
  professional?: boolean;
};

export function reportFileTitle(input: ReportNameInput) {
  const { section, date, month, span, batchName, personName, professional } = input;
  const withBatch = (title: string) => clean(batchName ? `${title} - ${batchName}` : title);
  switch (section) {
    case "attendance":
      return withBatch(month ? `Attendance Report ${reportMonth(month)}` : `Attendance Report ${reportDay(date)}`);
    case "assignments":
      if (span === "student") return clean(`Assignment History${personName ? ` - ${personName}` : ""}`);
      if (span === "batch") return withBatch(`Assignment Status ${month ? reportMonth(month) : "All"}`);
      return withBatch(span === "monthly" && month ? `Assignment Report ${reportMonth(month)}` : `Assignment Report ${reportDay(date)}`);
    case "teachers":
      return clean(`Teacher Payment Report ${reportMonth(month || date.slice(0, 7))}${personName ? ` - ${personName}` : ""}`);
    case "person":
      return clean(`${professional ? "Professional" : "Student"} Profile${personName ? ` - ${personName}` : ""}`);
    case "fees":
      return withBatch(`Payment Statement ${month ? reportMonth(month) : "All"}`);
    case "cash":
      return clean(`Cash Book Report ${month ? reportMonth(month) : "All months"}`);
  }
}
