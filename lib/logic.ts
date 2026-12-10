import type { Card, JournalMeta, SeriesId } from "./types";

export const WORD_TARGET = 750;
export const WEEKLY_GOAL = 3;
export const TIMEZONE = "Asia/Jakarta";

export function countWords(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
}

/** Drops every paragraph whose first non-space characters are `//`. Paragraphs are separated by blank lines. */
export function stripPrivate(text: string): string {
  return text
    .split(/\n\s*\n/)
    .filter((p) => !p.trimStart().startsWith("//"))
    .join("\n\n")
    .trim();
}

/** Calendar date (YYYY-MM-DD) in Jakarta for an instant. */
export function jakartaDate(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

function dateToUtcMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function utcMidnightToDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return utcMidnightToDate(dateToUtcMidnight(date) + days * 86_400_000);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((dateToUtcMidnight(to) - dateToUtcMidnight(from)) / 86_400_000);
}

/** Monday (YYYY-MM-DD) of the Jakarta week that contains `date`. */
export function weekStart(date: string): string {
  const dow = new Date(dateToUtcMidnight(date)).getUTCDay(); // 0 = Sunday
  const back = (dow + 6) % 7;
  return addDays(date, -back);
}

/** Posted cards whose postedAt falls in the Mon–Sun Jakarta week containing `today`. */
export function postedThisWeek(cards: Card[], today: string): number {
  const start = weekStart(today);
  return cards.filter(
    (c) => c.column === "posted" && c.postedAt && weekStart(jakartaDate(new Date(c.postedAt))) === start,
  ).length;
}

export interface WeekMark {
  weekStart: string;
  count: number;
  hit: boolean;
}

/** The last `n` weeks (oldest first, current week last) with their posted count. */
export function weekMarks(cards: Card[], today: string, n = 8): WeekMark[] {
  const current = weekStart(today);
  const counts = new Map<string, number>();
  for (const c of cards) {
    if (c.column !== "posted" || !c.postedAt) continue;
    const w = weekStart(jakartaDate(new Date(c.postedAt)));
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const marks: WeekMark[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const w = addDays(current, -7 * i);
    const count = counts.get(w) ?? 0;
    marks.push({ weekStart: w, count, hit: count >= WEEKLY_GOAL });
  }
  return marks;
}

export interface TrackerDay {
  date: string;
  done: boolean;
}

/** The 7 days ending today (oldest first). A day is done if it hit the word target or finished the timer. */
export function sevenDayTracker(meta: JournalMeta, today: string): TrackerDay[] {
  const days: TrackerDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i);
    const d = meta.done[date];
    days.push({ date, done: Boolean(d && (d.words || d.timer)) });
  }
  return days;
}

export const DAY_SERIES: SeriesId[] = ["discipline", "glowup"];

/** Day 1 is the start date itself. */
export function dayNumber(start: string, today: string): number {
  return daysBetween(start, today) + 1;
}

export function nextEpisode(cards: Card[], series: SeriesId): number {
  const used = cards.filter((c) => c.series === series && typeof c.episode === "number").map((c) => c.episode!);
  return used.length ? Math.max(...used) + 1 : 1;
}

/**
 * The on-screen series label for a card about to get a script.
 * Reuses the card's existing label when its series hasn't changed, so regenerating keeps the number.
 */
export function seriesLabel(args: {
  series: SeriesId;
  card?: Card;
  cards: Card[];
  start?: string;
  today: string;
}): { label: string; episode?: number } {
  const { series, card, cards, start, today } = args;
  if (card && card.series === series && card.label) {
    return { label: card.label, episode: card.episode };
  }
  if (DAY_SERIES.includes(series)) {
    return { label: `Day ${dayNumber(start || today, today)}` };
  }
  const episode = nextEpisode(cards, series);
  return { label: `#${episode}`, episode };
}
