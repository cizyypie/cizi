export const SESSION_COOKIE = "lf_session";

const SESSION_PAYLOAD = "life-first-content-os.v1";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Computes a deterministic HMAC-SHA256 session token using Web Crypto (works in Node & Edge Proxy). */
export async function signSessionToken(password: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(SESSION_PAYLOAD));
  return toHex(new Uint8Array(sig));
}

export async function verifySessionToken(token: string | undefined, password: string): Promise<boolean> {
  if (!token || !password) return false;
  const expected = await signSessionToken(password);
  return timingSafeEqual(token, expected);
}

export function getAppPassword(): string | null {
  const pw = process.env.APP_PASSWORD?.trim();
  return pw || null;
}

export function isPasswordMatch(candidate: string, expected: string): boolean {
  return timingSafeEqual(candidate, expected);
}
