"use client";

import { useState } from "react";
import { WEEKLY_GOAL, postedThisWeek, weekMarks } from "@/lib/logic";
import { cardTitle, onBoard } from "@/lib/progress";
import { seriesName } from "@/lib/series";
import type { Card, Column } from "@/lib/types";
import { Chip, FormatChip } from "./ui";

const COLUMNS: { id: Column; title: string }[] = [
  { id: "seeds", title: "Morning Seeds" },
  { id: "scripted", title: "Hooked & Scripted" },
  { id: "filmed", title: "Filmed (Low-Effort)" },
  { id: "posted", title: "Posted (3/Week Goal)" },
];

export default function Board(props: {
  today: string;
  cards: Card[];
  saveCards: (cards: Card[]) => void;
  openInCreate: (card: Card) => void;
  openStudio: (kind: "carousel" | "short", cardId: string) => void;
}) {
  const { cards, saveCards, today } = props;
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<Column | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const thisWeek = postedThisWeek(cards, today);
  const marks = weekMarks(cards, today, 8);

  function move(id: string, column: Column) {
    saveCards(
      cards.map((c) => {
        if (c.id !== id || c.column === column) return c;
        const next: Card = { ...c, column, updatedAt: new Date().toISOString() };
        if (column === "posted") next.postedAt = new Date().toISOString();
        else delete next.postedAt;
        return next;
      }),
    );
  }

  function remove(id: string) {
    saveCards(cards.filter((c) => c.id !== id));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      {/* Weekly goal: celebrates 3, never warns. */}
      <div className="flex flex-wrap items-center gap-6 rounded-xl border border-line bg-surface px-5 py-4">
        <div className="flex items-center gap-2" aria-label={`${thisWeek} of ${WEEKLY_GOAL} posts this week`}>
          {Array.from({ length: WEEKLY_GOAL }).map((_, i) => (
            <span
              key={i}
              className={`h-3 w-8 rounded-full transition-colors duration-700 ${i < thisWeek ? "bg-sage" : "bg-line"}`}
            />
          ))}
          <span className="ml-2 text-sm">
            {thisWeek >= WEEKLY_GOAL ? (
              <span className="text-sage">3 this week. That&apos;s the whole goal. Rest is allowed.</span>
            ) : (
              <span className="text-mute">
                {thisWeek} / {WEEKLY_GOAL} this week
              </span>
            )}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-1.5" title="Last 8 weeks">
          {marks.map((m) => (
            <span
              key={m.weekStart}
              title={`Week of ${m.weekStart}: ${m.count} posted`}
              className={`h-2 w-2 rounded-full ${m.hit ? "bg-sage" : m.count ? "bg-ink/25" : "bg-line"}`}
            />
          ))}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          // Drafts (seeds you've started on but not starred) live in Create → In progress.
          const list = onBoard(cards).filter((c) => c.column === col.id);
          return (
            <section
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col.id);
              }}
              onDragLeave={() => setOverCol((c) => (c === col.id ? null : c))}
              onDrop={() => {
                if (dragId) move(dragId, col.id);
                setDragId(null);
                setOverCol(null);
              }}
              className={`flex min-h-48 flex-col rounded-xl border bg-surface transition-colors ${
                overCol === col.id ? "border-purple/50" : "border-line"
              }`}
            >
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="text-sm font-medium">{col.title}</h2>
                <span className="font-mono text-xs text-faint">{list.length}</span>
              </header>
              <ul className="flex-1 space-y-2 overflow-y-auto p-3">
                {list.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={() => setDragId(c.id)}
                    onDragEnd={() => setDragId(null)}
                    className={`cursor-grab rounded-lg border border-line bg-canvas p-3 active:cursor-grabbing ${
                      dragId === c.id ? "opacity-40" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button className="text-left text-sm font-medium" onClick={() => setOpenId(openId === c.id ? null : c.id)}>
                        {cardTitle(c)}
                      </button>
                      <button onClick={() => remove(c.id)} title="Remove card" className="text-faint hover:text-terracotta">
                        ×
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <FormatChip format={c.format} />
                      {c.series && <Chip>{seriesName(c.series)}</Chip>}
                      {c.label && <Chip>{c.label}</Chip>}
                    </div>
                    {openId === c.id && (
                      <div className="mt-3 space-y-2 border-t border-line pt-3 text-xs text-mute">
                        {c.seed.quote && <p className="italic">“{c.seed.quote}”</p>}
                        {c.script && (
                          <>
                            <p className="text-ink">{c.script.onScreenText}</p>
                            <ol className="list-decimal space-y-1 pl-4">
                              {c.script.shots.map((s, i) => (
                                <li key={i}>{s.clip}</li>
                              ))}
                            </ol>
                            <p className="whitespace-pre-line">{c.script.voiceover}</p>
                          </>
                        )}
                      </div>
                    )}
                    <div className="mt-2 flex gap-3 text-xs text-faint">
                      {c.carousel && (
                        <button onClick={() => props.openStudio("carousel", c.id)} className="hover:text-ink">
                          Carousel Studio
                        </button>
                      )}
                      {c.short && (
                        <button onClick={() => props.openStudio("short", c.id)} className="hover:text-ink">
                          Short video
                        </button>
                      )}
                      {col.id === "seeds" && (
                        <button onClick={() => props.openInCreate(c)} className="hover:text-ink">
                          Open in Create →
                        </button>
                      )}
                      {col.id !== "posted" && (
                        <button
                          onClick={() => move(c.id, COLUMNS[COLUMNS.findIndex((x) => x.id === col.id) + 1].id)}
                          className="ml-auto hover:text-ink"
                        >
                          Move →
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
