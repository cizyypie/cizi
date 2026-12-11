import type { Card, FormatTag, Hook, MakeFormat, Seed, Slide } from "./types";

/**
 * Rules for picking work back up: what's saved shows again, and the AI only runs when there's
 * nothing saved yet or you press Regenerate.
 */

export const FORMAT_TAG: Record<MakeFormat, FormatTag> = {
  broll: "Short-Form",
  reel: "Short-Form",
  short: "Short-Form",
  carousel: "Carousel",
};

export function sameSeed(a: Seed, b: Seed): boolean {
  return a.title === b.title && a.quote === b.quote;
}

/** Create a brand-new, independent draft card from a journal topic (never touches existing cards). */
export function createDraftCard(args: {
  seed: Seed;
  date: string;
  format?: MakeFormat;
  id?: string;
  now?: string;
}): Card {
  const now = args.now ?? new Date().toISOString();
  return {
    id: args.id ?? crypto.randomUUID(),
    seed: args.seed,
    column: "seeds",
    format: args.format ? FORMAT_TAG[args.format] : "Short-Form",
    createdAt: now,
    updatedAt: now,
    draft: true,
    seedDate: args.date,
    ...(args.format ? { lastFormat: args.format } : {}),
  };
}

export function hasFormat(card: Card | null | undefined, f: MakeFormat): boolean {
  if (!card) return false;
  return Boolean(f === "broll" ? card.script : card[f]);
}

/** True when the saved format was written for this hook. */
export function isFresh(card: Card | null | undefined, f: MakeFormat, hookText: string): boolean {
  if (!hasFormat(card, f)) return false;
  const madeFor = card!.madeFor?.[f];
  return madeFor !== undefined ? madeFor === hookText : card!.hook?.text === hookText;
}

/** Formats you edit by hand in a studio; they're never replaced without asking. */
export const EDITED_FORMATS: MakeFormat[] = ["carousel", "short"];

/**
 * Should picking this hook/format write it now?
 * - nothing saved for this format → yes
 * - saved for an older hook → yes for scripts (B-roll, Reel); no for studio formats (you may have edited them)
 */
export function shouldAutoMake(card: Card | null | undefined, f: MakeFormat, hookText: string): boolean {
  if (!hasFormat(card, f)) return true;
  if (isFresh(card, f, hookText)) return false;
  return !EDITED_FORMATS.includes(f);
}

/**
 * Choosing a hook. Older cards didn't record which hook each format was written for (it was
 * always `card.hook`), so that's filled in first; otherwise they'd all look written for the new hook.
 */
export function withHook(card: Card, hook: Hook): Partial<Card> {
  const madeFor = { ...card.madeFor };
  if (card.hook) for (const f of madeFormats(card)) madeFor[f] ??= card.hook.text;
  return { hook, madeFor };
}

export type Stage = "seed" | "meaning" | "hook" | "made";

export function stage(card: Card): Stage {
  if ((["broll", "reel", "carousel", "short"] as MakeFormat[]).some((f) => hasFormat(card, f))) return "made";
  if (card.hook) return "hook";
  if (card.meaning) return "meaning";
  return "seed";
}

export function madeFormats(card: Card): MakeFormat[] {
  return (["broll", "reel", "carousel", "short"] as MakeFormat[]).filter((f) => hasFormat(card, f));
}

export const editedAt = (c: Card): string => c.updatedAt ?? c.createdAt ?? "";

/** Everything not posted yet, last edited first. */
export function inProgress(cards: Card[]): Card[] {
  return cards.filter((c) => c.column !== "posted").sort((a, b) => editedAt(b).localeCompare(editedAt(a)));
}

/** The format a card is shown as on Home: the one you were last on, else the first one made. */
export function mainFormat(card: Card): MakeFormat | null {
  if (card.lastFormat && hasFormat(card, card.lastFormat)) return card.lastFormat;
  return madeFormats(card)[0] ?? null;
}

/** Cards belonging to a studio: already made in that format, or a draft started for it. */
export function inStudio(cards: Card[], format: MakeFormat): Card[] {
  return cards
    .filter((c) => hasFormat(c, format) || (c.lastFormat === format && madeFormats(c).length === 0))
    .sort((a, b) => editedAt(b).localeCompare(editedAt(a)));
}

/** A blank carousel is named after its cover once you write one. */
export function cardTitle(card: Card): string {
  if (card.blank) {
    const own = card.carousel?.slides[0]?.title.trim() || card.short?.lines[0]?.trim();
    if (own) return own.split("\n")[0];
  }
  return card.seed.title;
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", "2 weeks ago", "3 months ago". */
export function editedAgo(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const min = Math.max(0, Math.floor((now - t) / 60000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.floor(d / 7)} weeks ago`;
  const m = Math.floor(d / 30);
  return m < 24 ? `${m} months ago` : `${Math.floor(d / 365)} years ago`;
}

export function onBoard(cards: Card[]): Card[] {
  return cards.filter((c) => !c.draft);
}

/** Old slides kept the background photo in `image` with imageMode "full"; move it to `bgImage`. */
export function normalizeSlide(s: Slide): Slide {
  if (s.image && s.imageMode === "full") {
    return { ...s, bgImage: s.image, image: undefined, imageMode: undefined, bgDim: s.bgDim ?? 55 };
  }
  return s.bgDim === undefined && s.bgImage ? { ...s, bgDim: 55 } : s;
}
