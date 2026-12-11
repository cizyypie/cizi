import { connection } from "next/server";
import { handle } from "@/lib/http";
import { jakartaDate } from "@/lib/logic";
import { readSeeds } from "@/lib/store";

/** GET /api/seeds?date=YYYY-MM-DD → the seeds already found for that day, or null if none yet. */
export async function GET(request: Request) {
  await connection();
  return handle(async () => {
    const date = new URL(request.url).searchParams.get("date") || jakartaDate();
    return { date, seeds: await readSeeds(date) };
  });
}
