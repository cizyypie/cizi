import { generateGuarded } from "@/lib/guarded";
import { handle } from "@/lib/http";
import { longFormPrompt, systemPrompt } from "@/lib/prompts";
import { readCards, readSettings, writeCards } from "@/lib/store";
import type { Card, LongForm } from "@/lib/types";

/** POST /api/ai/longform { cardId } → expands the card's Reel script into a 3–5 minute outline. */
export async function POST(request: Request) {
  return handle(async () => {
    const { cardId } = (await request.json()) as { cardId: string };
    const [settings, cards] = await Promise.all([readSettings(), readCards()]);
    const card = cards.find((c) => c.id === cardId);
    if (!card?.reel || !card.meaning || !card.hook) throw new Error("Write the Reel script first.");

    const longForm = await generateGuarded<LongForm>({
      system: systemPrompt(settings),
      ...longFormPrompt({
        seed: card.seed,
        meaning: card.meaning,
        hook: card.hook,
        label: card.label ?? "",
        settings,
        reel: card.reel,
      }),
    });
    // Re-read: the board may have changed while this was being written.
    const fresh = await readCards();
    const latest = fresh.find((c) => c.id === cardId) ?? card;
    const updated: Card = { ...latest, updatedAt: new Date().toISOString(), format: "Long-Form", reel: { ...(latest.reel ?? card.reel), longForm } };
    const next = fresh.some((c) => c.id === cardId) ? fresh.map((c) => (c.id === cardId ? updated : c)) : [...fresh, updated];
    await writeCards(next);
    return { card: updated, cards: next };
  });
}
