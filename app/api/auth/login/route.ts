import { NextResponse } from "next/server";
import { getAppPassword, isPasswordMatch, SESSION_COOKIE, signSessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const expected = getAppPassword();
  if (!expected) {
    return NextResponse.json({ ok: true });
  }
  const body = (await request.json().catch(() => ({}))) as { password?: string };
  const candidate = typeof body.password === "string" ? body.password : "";
  if (!isPasswordMatch(candidate, expected)) {
    return NextResponse.json({ error: "Incorrect passcode." }, { status: 401 });
  }
  const token = await signSessionToken(expected);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
