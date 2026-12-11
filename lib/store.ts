import "server-only";
import { mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { checkText } from "./guard";
import { DEFAULT_SETTINGS } from "./series";
import { isSupabaseEnabled, sbReadKv, sbSelect, sbUpsert, sbWriteKv } from "./supabase";
import type { Card, JournalMeta, Seed, SeriesId, Settings, StyleCard } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const JOURNAL_DIR = path.join(DATA_DIR, "journal");
const SEEDS_DIR = path.join(DATA_DIR, "seeds");

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw err;
  }
}

/** Write to a temp file then rename, so a crash never leaves half a file. */
async function writeAtomic(full: string, content: string): Promise<void> {
  await mkdir(path.dirname(full), { recursive: true });
  const tmp = `${full}.tmp`;
  await writeFile(tmp, content, "utf8");
  await rename(tmp, full);
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await writeAtomic(path.join(DATA_DIR, file), JSON.stringify(value, null, 2));
}

function assertDate(date: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date: ${date}`);
}

export async function readJournal(date: string): Promise<string> {
  assertDate(date);
  if (isSupabaseEnabled()) {
    const rows = await sbSelect<{ text: string }>("journals", `date=eq.${date}&select=text&limit=1`);
    return rows[0]?.text ?? "";
  }
  try {
    return await readFile(path.join(JOURNAL_DIR, `${date}.md`), "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw err;
  }
}

export async function writeJournal(date: string, text: string): Promise<void> {
  assertDate(date);
  if (isSupabaseEnabled()) {
    await sbUpsert("journals", { date, text, updated_at: new Date().toISOString() }, "date");
    return;
  }
  await writeAtomic(path.join(JOURNAL_DIR, `${date}.md`), text);
}

/** Every saved entry's date, newest first. */
export async function listJournalDates(): Promise<string[]> {
  if (isSupabaseEnabled()) {
    const rows = await sbSelect<{ date: string }>("journals", "select=date&order=date.desc");
    return rows.map((r) => r.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  }
  try {
    const names = await readdir(JOURNAL_DIR);
    return names
      .filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n))
      .map((n) => n.slice(0, 10))
      .sort()
      .reverse();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

/** When a page was last saved (ISO), or null if it doesn't exist. */
export async function journalUpdatedAt(date: string): Promise<string | null> {
  assertDate(date);
  if (isSupabaseEnabled()) {
    const rows = await sbSelect<{ updated_at: string }>("journals", `date=eq.${date}&select=updated_at&limit=1`);
    return rows[0]?.updated_at ?? null;
  }
  try {
    return (await stat(path.join(JOURNAL_DIR, `${date}.md`))).mtime.toISOString();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function readSeeds(date: string): Promise<Seed[] | null> {
  assertDate(date);
  if (isSupabaseEnabled()) return sbReadKv<Seed[] | null>(`seeds:${date}`, null);
  return readJson<Seed[] | null>(path.join("seeds", `${date}.json`), null);
}

export async function writeSeeds(date: string, seeds: Seed[]): Promise<void> {
  assertDate(date);
  if (isSupabaseEnabled()) {
    await sbWriteKv(`seeds:${date}`, seeds);
    return;
  }
  await writeAtomic(path.join(SEEDS_DIR, `${date}.json`), JSON.stringify(seeds, null, 2));
}

export const readJournalMeta = () =>
  isSupabaseEnabled()
    ? sbReadKv<JournalMeta>("journal-meta", { done: {} })
    : readJson<JournalMeta>("journal-meta.json", { done: {} });
export const writeJournalMeta = (meta: JournalMeta) =>
  isSupabaseEnabled() ? sbWriteKv("journal-meta", meta) : writeJson("journal-meta.json", meta);

/**
 * Saved style cards are merged over the defaults. Any field that names an inspiration creator or
 * holds one of their real lines (e.g. from before quotes were replaced by patterns) falls back to the default.
 */
function cleanStyleCards(saved: Partial<Settings["styleCards"]> = {}): Settings["styleCards"] {
  const out = { ...DEFAULT_SETTINGS.styleCards };
  for (const id of Object.keys(out) as SeriesId[]) {
    const card = saved[id];
    if (!card) continue;
    const merged = { ...out[id] };
    for (const key of Object.keys(merged) as (keyof StyleCard)[]) {
      if (typeof card[key] === "string" && !checkText(card[key])) merged[key] = card[key];
    }
    out[id] = merged;
  }
  return out;
}

export async function readSettings(): Promise<Settings> {
  const saved = isSupabaseEnabled()
    ? await sbReadKv<Partial<Settings>>("settings", {})
    : await readJson<Partial<Settings>>("settings.json", {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    styleCards: cleanStyleCards(saved.styleCards),
    seriesStart: { ...saved.seriesStart },
  };
}
export const writeSettings = (s: Settings) =>
  isSupabaseEnabled() ? sbWriteKv("settings", s) : writeJson("settings.json", s);

export const readCards = () =>
  isSupabaseEnabled() ? sbReadKv<Card[]>("board", []) : readJson<Card[]>("board.json", []);
export const writeCards = (cards: Card[]) =>
  isSupabaseEnabled() ? sbWriteKv("board", cards) : writeJson("board.json", cards);
