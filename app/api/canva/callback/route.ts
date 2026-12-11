import { connection } from "next/server";
import { NextResponse } from "next/server";
import { completeCanvaAuth } from "@/lib/canva";

export async function GET(request: Request) {
  await connection();
  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;
  const errParam = reqUrl.searchParams.get("error_description") || reqUrl.searchParams.get("error");
  if (errParam) {
    return NextResponse.redirect(`${origin}/?canva_error=${encodeURIComponent(errParam)}`);
  }
  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  if (!code || !state) {
    return NextResponse.redirect(`${origin}/?canva_error=${encodeURIComponent("Missing OAuth code or state from Canva.")}`);
  }
  try {
    await completeCanvaAuth(code, state);
    return NextResponse.redirect(`${origin}/?canva=connected`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to complete Canva connection.";
    return NextResponse.redirect(`${origin}/?canva_error=${encodeURIComponent(message)}`);
  }
}
