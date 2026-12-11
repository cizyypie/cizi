import { generateJson } from "@/lib/gemini";
import { handle } from "@/lib/http";
import { stripPrivate } from "@/lib/logic";
import { seedsPrompt, systemPrompt } from "@/lib/prompts";
import { readJournal, readSettings, writeSeeds } from "@/lib/store";
import type { Seed } from "@/lib/types";

/**
 * POST /api/ai/seeds { date } → 3–5 seeds from that day's saved entry, saved for that day.
 * The only place journal text is sent to Gemini; `//` paragraphs are removed first.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const { date } = (await request.json()) as { date: string };
    const journal = stripPrivate(await readJournal(date));
    if (!journal) throw new Error("This page is empty (or all private). Write something first.");
    const settings = await readSettings();
    const { prompt, schema } = seedsPrompt(journal);
    const out = await generateJson<{ seeds: Seed[] }>({ system: systemPrompt(settings), prompt, schema });
    await writeSeeds(date, out.seeds);
    return out.seeds;
  });
}
