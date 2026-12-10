import { connection } from "next/server";
import { handle } from "@/lib/http";
import { readSettings, writeSettings } from "@/lib/store";
import type { Settings } from "@/lib/types";

export async function GET() {
  await connection();
  return handle(readSettings);
}

/** PUT /api/settings with a partial Settings object; merges and returns the full settings. */
export async function PUT(request: Request) {
  return handle(async () => {
    const patch = (await request.json()) as Partial<Settings>;
    const current = await readSettings();
    const next: Settings = {
      ...current,
      ...patch,
      styleCards: { ...current.styleCards, ...patch.styleCards },
      seriesStart: { ...current.seriesStart, ...patch.seriesStart },
    };
    await writeSettings(next);
    return next;
  });
}
