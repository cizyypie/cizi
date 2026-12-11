import { toCarouselDoc, toShortDoc } from "@/lib/docs";
import { generateGuarded } from "@/lib/guarded";
import { handle } from "@/lib/http";
import { DAY_SERIES, jakartaDate, seriesLabel } from "@/lib/logic";
import { brollPrompt, carouselPrompt, reelPrompt, shortPrompt, systemPrompt, type CarouselAi, type ShortAi } from "@/lib/prompts";
import { AI_STICKER_REFS } from "@/lib/stickers";
import { readCards, readSettings, writeCards, writeSettings } from "@/lib/store";
import type { BrollScript, Card, FormatTag, Hook, MakeFormat, Meaning, ReelScript, Seed } from "@/lib/types";

const FORMAT_TAG: Record<MakeFormat, FormatTag> = {
  broll: "Short-Form",
  reel: "Short-Form",
  short: "Short-Form",
  carousel: "Carousel",
};

/**
 * POST /api/ai/make { format, seed, meaning, hook, cardId? }
 * Writes the chosen format (B-roll, Reel script, carousel or short video), saves it on the board card
 * and moves the card to Hooked & Scripted.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const body = (await request.json()) as { format: MakeFormat; seed: Seed; meaning: Meaning; hook: Hook; cardId?: string };
    const { format, seed, meaning, hook } = body;
    const [settings, cards] = await Promise.all([readSettings(), readCards()]);
    const today = jakartaDate();
    const series = meaning.series;
    const existing = cards.find((c) => c.id === body.cardId);

    if (DAY_SERIES.includes(series) && !settings.seriesStart[series]) {
      settings.seriesStart[series] = today;
      await writeSettings(settings);
    }
    const { label, episode } = seriesLabel({ series, card: existing, cards, start: settings.seriesStart[series], today });

    const system = systemPrompt(settings);
    const args = { seed, meaning, hook, label, settings };
    const patch: Partial<Card> = {};

    if (format === "broll") {
      const script = await generateGuarded<BrollScript>({ system, ...brollPrompt(args) });
      if (!script.onScreenText.includes(label)) script.onScreenText = `${label} · ${script.onScreenText}`;
      patch.script = script;
    } else if (format === "reel") {
      const reel = await generateGuarded<ReelScript>({ system, ...reelPrompt(args) });
      if (!reel.onScreenHook.includes(label)) reel.onScreenHook = `${label} · ${reel.onScreenHook}`;
      patch.reel = reel;
    } else if (format === "carousel") {
      const ai = await generateGuarded<CarouselAi>({ system, ...carouselPrompt(args, AI_STICKER_REFS) });
      patch.carousel = toCarouselDoc(ai);
    } else if (format === "short") {
      const ai = await generateGuarded<ShortAi>({ system, ...shortPrompt(args, AI_STICKER_REFS) });
      patch.short = toShortDoc(ai);
    } else {
      throw new Error(`Unknown format: ${format}`);
    }

    // Writing takes a while; re-read so edits saved meanwhile (other cards, drafts) aren't lost.
    const fresh = await readCards();
    const base = fresh.find((c) => c.id === body.cardId) ?? existing;
    const card: Card = {
      ...(base ?? { id: crypto.randomUUID(), createdAt: new Date().toISOString(), format: "Short-Form" as const }),
      ...patch,
      seed,
      series,
      meaning,
      hook,
      label,
      episode,
      format: FORMAT_TAG[format],
      column: base && base.column !== "seeds" ? base.column : "scripted",
      draft: false,
      updatedAt: new Date().toISOString(),
      lastFormat: format,
      madeFor: { ...base?.madeFor, [format]: hook.text },
    };
    const next = fresh.some((c) => c.id === card.id) ? fresh.map((c) => (c.id === card.id ? card : c)) : [...fresh, card];
    await writeCards(next);
    return { card, cards: next };
  });
}
