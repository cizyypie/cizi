import { connection } from "next/server";
import { NextResponse } from "next/server";
import { startCanvaAuth } from "@/lib/canva";

export async function GET(request: Request) {
  await connection();
  try {
    const url = await startCanvaAuth();
    return NextResponse.redirect(url);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not start Canva connection.";
    const origin = new URL(request.url).origin;
    return NextResponse.redirect(`${origin}/?canva_error=${encodeURIComponent(message)}`);
  }
}
