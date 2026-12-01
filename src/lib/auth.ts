import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getStore } from "@/lib/store";
import { safeEqual, usableSecret } from "@/lib/security";
import type { Session } from "@/lib/types";

const SESSION_PREFIX = "v1";

function sessionSecret() {
  return process.env.ADMIN_PASSWORD || process.env.COUNSELLOR_PASSWORD || "";
}

function sessionLifetime(remember: boolean) {
  return remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
}

export function signSession(role: Session["role"], remember = false) {
  const secret = sessionSecret();
  const exp = Math.floor(Date.now() / 1000) + sessionLifetime(remember);
  const payload = Buffer.from(JSON.stringify({ role, exp }), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return {
    token: `${SESSION_PREFIX}.${payload}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function readSignedSession(token: string): Session | null {
  const [prefix, payload, sig] = token.split(".");
  const secret = sessionSecret();
  if (prefix !== SESSION_PREFIX || !payload || !sig || !usableSecret(secret)) return null;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const left = Buffer.from(expected);
  const right = Buffer.from(sig);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { role?: string; exp?: number };
    if ((data.role !== "admin" && data.role !== "counsellor") || typeof data.exp !== "number") return null;
    if (data.exp <= Math.floor(Date.now() / 1000)) return null;
    return { role: data.role, expiresAt: new Date(data.exp * 1000).toISOString() };
  } catch {
    return null;
  }
}

async function sessionForToken(token: string) {
  const signed = readSignedSession(token);
  if (signed) return signed;
  return getStore().getSession(token);
}

export function tokenFromRequest(req: Request) {
  const authorization = req.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice(7).trim();
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === "sv_session") return decodeURIComponent(rest.join("="));
  }
  return null;
}

export async function sessionFromRequest(req: Request): Promise<Session | null> {
  const token = tokenFromRequest(req);
  if (!token) return null;
  return sessionForToken(token);
}

export async function currentSession() {
  const token = (await cookies()).get("sv_session")?.value;
  if (!token) return null;
  return sessionForToken(token);
}

export function sessionCookie(token: string, remember = false) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  return `sv_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `sv_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function adminConfigured() {
  return usableSecret(process.env.ADMIN_PASSWORD) || usableSecret(process.env.COUNSELLOR_PASSWORD);
}

export function roleForPassword(password: string): Session["role"] | null {
  const admin = process.env.ADMIN_PASSWORD || "";
  const counsellor = process.env.COUNSELLOR_PASSWORD || "";
  if (usableSecret(admin) && safeEqual(password, admin)) return "admin";
  if (usableSecret(counsellor) && safeEqual(password, counsellor)) return "counsellor";
  return null;
}
