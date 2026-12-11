import type { BatchMember, LearnerType, RemovedLearner, TrainingBatch } from "@/lib/types";

export const STARTER_BATCHES: TrainingBatch[] = [
  {
    id: "SVB-SASI",
    name: "SASI",
    label: "1st batch",
    learnerType: "student",
    sort: 1,
    createdAt: "2026-11-16T00:00:00.000Z",
    groupLink: "",
  },
  {
    id: "SVB-WISE",
    name: "WISE",
    label: "2nd batch",
    learnerType: "student",
    sort: 2,
    createdAt: "2026-11-16T00:00:00.000Z",
    groupLink: "",
  },
];

export type MessageTemplate = { id: string; label: string; text: string };

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  { id: "call", label: "Call me now", text: "Hi {name}, please call me when you see this." },
  { id: "start", label: "Class starting", text: "Hi {name}, class is starting. Please join now." },
  { id: "cancel", label: "Class cancelled", text: "Hi {name}, today's class is cancelled. I will share the new time." },
  { id: "time", label: "Time changed", text: "Hi {name}, the class time has changed. Please check the new timing." },
  { id: "absent", label: "Absent check-in", text: "Hi {name}, you were marked absent today. Reply here if you are joining late." },
];

export function defaultMessageTemplates(): MessageTemplate[] {
  return MESSAGE_TEMPLATES.map((item) => ({ ...item }));
}

export function messageTemplatesFrom(raw: string | undefined | null): MessageTemplate[] {
  if (raw == null || raw === "") return defaultMessageTemplates();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return defaultMessageTemplates();
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Partial<MessageTemplate>;
      const id = String(row.id || "").trim();
      const label = String(row.label || "").trim();
      const text = String(row.text || "").trim();
      if (!id || !label || !text) return [];
      return [{ id, label, text }];
    });
  } catch {
    return defaultMessageTemplates();
  }
}

const AVATARS = ["#7c5cbf", "#3b6fd8", "#e08a2c", "#d15a78", "#1f9d78", "#6d5bd0"];

const studentLooks = [
  { from: "#064e3b", to: "#059669" },
  { from: "#4c1d95", to: "#7c3aed" },
  { from: "#9a3412", to: "#ea580c" },
  { from: "#9f1239", to: "#e11d48" },
  { from: "#1e3a8a", to: "#2563eb" },
  { from: "#854d0e", to: "#d97706" },
  { from: "#155e75", to: "#0891b2" },
];

const professionalLooks = [
  { from: "#312e81", to: "#4f46e5" },
  { from: "#9f1239", to: "#e11d48" },
  { from: "#9a3412", to: "#ea580c" },
  { from: "#155e75", to: "#0891b2" },
  { from: "#3f6212", to: "#65a30d" },
  { from: "#1e3a8a", to: "#2563eb" },
];

export function batchLook(batch: { name: string; learnerType: LearnerType; sort: number }) {
  const name = batch.name.trim().toLowerCase();
  if (batch.learnerType === "student" && name === "sasi") return studentLooks[0]!;
  if (batch.learnerType === "student" && name === "wise") return studentLooks[1]!;
  const palette = batch.learnerType === "student" ? studentLooks : professionalLooks;
  return palette[(Math.max(batch.sort, 1) - 1) % palette.length]!;
}

export function ordinalLabel(index: number) {
  const mod = index % 100;
  const suffix = mod >= 11 && mod <= 13 ? "th" : index % 10 === 1 ? "st" : index % 10 === 2 ? "nd" : index % 10 === 3 ? "rd" : "th";
  return `${index}${suffix} batch`;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() || "").join("");
  return letters || "?";
}

export function avatarColor(name: string) {
  let total = 0;
  for (const char of name) total += char.charCodeAt(0);
  return AVATARS[total % AVATARS.length]!;
}

export function displayPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  return phone;
}

export function callHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `tel:+91${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `tel:+${digits}`;
  return null;
}

export function groupHref(link: string) {
  const value = link.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "chat.whatsapp.com" || url.pathname.length < 2) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function groupMessage(template: string) {
  return template.replaceAll("{name}", "everyone").trim();
}

export function whatsAppHref(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const number = digits.length === 10 ? `91${digits}` : digits;
  if (number.length < 8 || number.length > 15) return null;
  const url = new URL(`https://wa.me/${number}`);
  if (text.trim()) url.searchParams.set("text", text.trim());
  return url.toString();
}

export function personalize(template: string, name: string) {
  const first = name.trim().split(/\s+/)[0] || name;
  return template.replaceAll("{name}", first);
}

export function deskDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
}

/**
 * People taken out of one batch and put in another (moved, not dropped) still have a
 * "removed" record. Hide those from "Sent back to Registrations": a person counts as
 * moved when their phone number (or, with no phone, their name) is in any batch today.
 */
export function droppedOnly(removed: RemovedLearner[], current: BatchMember[]) {
  const phone = (value: string) => value.replace(/\D/g, "").slice(-10);
  const name = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const phones = new Set(current.map((member) => phone(member.phone)).filter(Boolean));
  const names = new Set(current.map((member) => name(member.fullName)));
  return removed.filter((item) => {
    const digits = phone(item.phone);
    return digits ? !phones.has(digits) : !names.has(name(item.fullName));
  });
}
