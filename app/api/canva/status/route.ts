import { connection } from "next/server";
import { getCanvaStatus } from "@/lib/canva";
import { handle } from "@/lib/http";

export async function GET() {
  await connection();
  return handle(getCanvaStatus);
}
