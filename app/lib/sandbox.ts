// Server-only: a per-browser sandbox id, so each visitor's refund requests and audit log are
// theirs alone (PRODUCT_SPEC.md section 3.5). The id is random and carries no personal data; it
// only scopes demo records, which expire after SANDBOX_TTL_DAYS.
import crypto from "crypto";
import { SANDBOX_TTL_DAYS } from "@/app/lib/approvals";

export const SANDBOX_COOKIE = "csa_sandbox";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

/** The request's sandbox id, or a new one (then set `setCookie` on the response). */
export function sandboxFor(req: Request): { id: string; setCookie: string | null } {
  const existing = readCookie(req, SANDBOX_COOKIE);
  if (existing && UUID.test(existing)) return { id: existing, setCookie: null };
  const id = crypto.randomUUID();
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return {
    id,
    setCookie: `${SANDBOX_COOKIE}=${id}; Path=/; Max-Age=${SANDBOX_TTL_DAYS * 24 * 60 * 60}; HttpOnly; SameSite=Lax${secure}`,
  };
}

/** The sandbox id only if the browser already has one (read-only routes don't create one). */
export function existingSandbox(req: Request): string | null {
  const existing = readCookie(req, SANDBOX_COOKIE);
  return existing && UUID.test(existing) ? existing : null;
}
