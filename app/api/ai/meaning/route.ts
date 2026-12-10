import { generateGuarded } from "@/lib/guarded";
import { handle } from "@/lib/http";
import { meaningPrompt, systemPrompt } from "@/lib/prompts";
import { readSettings } from "@/lib/store";
import type { Hook, Meaning, Seed, SeriesId } from "@/lib/types";

const ORDER: Hook["type"][] = ["deep-question", "relatable-callout", "honest-confession"];

/** POST /api/ai/meaning { seed, series? } → suggested series, how it helps someone, and 3 hooks. */
export async function POST(request: Request) {
  return handle(async () => {
    const { seed, series } = (await request.json()) as { seed: Seed; series?: SeriesId };
    const settings = await readSettings();
    const { prompt, schema } = meaningPrompt(seed, settings, series);
    const out = await generateGuarded<Meaning>({ system: systemPrompt(settings), prompt, schema });
    if (series) out.series = series;
    out.hooks.sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
    return out;
  });
}
