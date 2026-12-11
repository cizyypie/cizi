"use client";

import { WORD_TARGET } from "@/lib/logic";
import type { HomePage } from "@/lib/nav";
import { editedAgo, editedAt, inProgress } from "@/lib/progress";
import type { Card, MakeFormat, Seed } from "@/lib/types";
import { ErrorNote, Spinner } from "../ui";
import { CardTile, JournalThumb, KindIcon, Tile, prettyDate, useJournalEntries, type JournalEntry } from "./shared";

export type { HomePage };

/** What Home and the studio pages can do; App wires these up. */
export interface HomeActions {
  today: string;
  handle: string;
  cards: Card[];
  go: (page: HomePage) => void;
  goHome: () => void;
  goBack: () => void;
  backLabel: string | null;
  writePage: (date: string) => void;
  findSeeds: (date: string, format?: MakeFormat) => void;
  /** Open a card where you'd continue it: its studio, or Create. */
  openCard: (card: Card, as?: MakeFormat) => void;
  /** Always create a brand-new draft from a journal topic, leaving existing progress untouched. */
  startNewDraft: (seed: Seed, date: string, format: MakeFormat) => void;
  newBlank: (kind: "carousel" | "short") => void;
  discard: (card: Card) => void;
}

type Item = { at: string; key: string; node: React.ReactNode };

/** Unfinished pages and unposted content, last edited first; today's empty page always leads. */
export function UnfinishedItems(props: { a: HomeActions; entries: JournalEntry[] }) {
  const { a, entries } = props;
  const todayEntry = entries.find((e) => e.date === a.today);
  const items: Item[] = [];
  for (const e of entries) {
    if (e.done || !e.words) continue;
    items.push({
      at: e.updatedAt ?? `${e.date}T00:00:00`,
      key: `j-${e.date}`,
      node: (
        <Tile
          key={`j-${e.date}`}
          thumb={<JournalThumb preview={e.preview} words={e.words} />}
          title={e.date === a.today ? "Today's page" : `${prettyDate(e.date)} page`}
          kind="journal"
          meta={`${e.words}/${WORD_TARGET} words${e.updatedAt ? ` · Edited ${editedAgo(e.updatedAt)}` : ""}`}
          highlight={e.date === a.today}
          onOpen={() => a.writePage(e.date)}
        />
      ),
    });
  }
  for (const c of inProgress(a.cards)) {
    items.push({
      at: editedAt(c),
      key: c.id,
      node: <CardTile key={c.id} card={c} handle={a.handle} onOpen={() => a.openCard(c)} onDiscard={() => a.discard(c)} />,
    });
  }
  items.sort((x, y) => y.at.localeCompare(x.at));
  const todayEmpty = !todayEntry?.words;
  return (
    <>
      {todayEmpty && (
        <Tile
          thumb={<JournalThumb preview="" words={0} empty />}
          title="Today's page"
          kind="journal"
          meta="not started"
          highlight
          onOpen={() => a.writePage(a.today)}
        />
      )}
      {items.map((i) => i.node)}
    </>
  );
}

const SHORTCUTS: { id: string; label: string; icon: Parameters<typeof KindIcon>[0]["name"]; tint: string }[] = [
  { id: "new", label: "New page", icon: "new", tint: "bg-sage/15 text-sage" },
  { id: "journal", label: "Journal", icon: "journal", tint: "bg-sage/15 text-sage" },
  { id: "seeds", label: "Find seeds", icon: "seeds", tint: "bg-ink/10 text-ink" },
  { id: "carousel", label: "Carousel Studio", icon: "carousel", tint: "bg-purple/15 text-purple" },
  { id: "short", label: "Short Video Studio", icon: "short", tint: "bg-purple/15 text-purple" },
  { id: "reel", label: "Reel scripts", icon: "reel", tint: "bg-terracotta/15 text-terracotta" },
  { id: "broll", label: "B-roll scripts", icon: "broll", tint: "bg-terracotta/15 text-terracotta" },
];

export default function Home({ a }: { a: HomeActions }) {
  const { entries, error } = useJournalEntries();

  function shortcut(id: string) {
    if (id === "new") a.writePage(a.today);
    else if (id === "seeds") a.findSeeds(a.today);
    else a.go(id as HomePage);
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <h2 className="text-center text-3xl font-semibold tracking-tight">What will you document today?</h2>
        <p className="mt-2 text-center text-sm text-faint">Live it first. The content can wait.</p>

        <nav className="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-5" aria-label="Start something">
          {SHORTCUTS.map((s) => (
            <button key={s.id} onClick={() => shortcut(s.id)} className="group flex w-20 flex-col items-center gap-2 text-center">
              <span className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5 ${s.tint}`}>
                <KindIcon name={s.icon} />
              </span>
              <span className="text-xs leading-tight text-mute group-hover:text-ink">{s.label}</span>
            </button>
          ))}
        </nav>

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold tracking-tight">Continue where you left off</h3>
            <button onClick={() => a.go("progress")} className="text-sm text-mute hover:text-ink">
              See all
            </button>
          </div>
          {error && <ErrorNote message={error} />}
          {!entries && !error && <Spinner label="Loading…" />}
          {entries && (
            <div className="flex gap-4 overflow-x-auto pb-3">
              <UnfinishedItems a={a} entries={entries} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
