"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { WORD_TARGET } from "@/lib/logic";
import { inStudio, mainFormat, sameSeed } from "@/lib/progress";
import type { MakeFormat, Seed } from "@/lib/types";
import { Button, ErrorNote, Spinner } from "../ui";
import { UnfinishedItems, type HomeActions, type HomePage } from "./Home";
import { CardTile, JournalThumb, KIND, Tile, prettyDate, useJournalEntries } from "./shared";

const INFO: Record<Exclude<HomePage, "home">, { title: string; note: string }> = {
  journal: { title: "Journal", note: "Every morning page. Paragraphs starting with // are never sent to the AI." },
  progress: { title: "Continue where you left off", note: "Unfinished pages and everything not posted yet." },
  carousel: { title: "Carousel Studio", note: "5–7 slides you edit, preview and download." },
  short: { title: "Short Video Studio", note: "Really short silent text or quote videos (4–12 s)." },
  reel: { title: "Reel scripts", note: "Talking-head scripts with a filming plan." },
  broll: { title: "B-roll scripts", note: "Zero-face shot lists, on-screen text and voiceover." },
};

function Shell(props: { page: Exclude<HomePage, "home">; a: HomeActions; actions?: React.ReactNode; children: React.ReactNode }) {
  const info = INFO[props.page];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-6 py-6">
        <div className="flex items-center gap-3">
          {props.a.backLabel && (
            <button
              onClick={() => props.a.goBack()}
              className="text-xs text-faint hover:text-ink"
              title={`Back to ${props.a.backLabel}`}
            >
              ← Back{props.a.backLabel !== "Home" ? ` (${props.a.backLabel})` : ""}
            </button>
          )}
          <button onClick={() => props.a.goHome()} className="text-xs text-faint hover:text-ink">
            Home
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{info.title}</h2>
            <p className="mt-1 text-sm text-faint">{info.note}</p>
          </div>
          <div className="flex gap-2">{props.actions}</div>
        </div>
        <div className="mt-6 flex flex-wrap gap-5">{props.children}</div>
      </div>
    </div>
  );
}

export default function StudioPage({ page, a }: { page: Exclude<HomePage, "home">; a: HomeActions }) {
  const [picking, setPicking] = useState(false);
  if (page === "journal") return <JournalPage a={a} />;
  if (page === "progress") return <ProgressPage a={a} />;

  const format = page;
  const list = inStudio(a.cards, format);
  const label = KIND[format].label.toLowerCase();

  return (
    <Shell
      page={format}
      a={a}
      actions={
        <>
          {(format === "carousel" || format === "short") && <Button onClick={() => a.newBlank(format)}>Blank {label}</Button>}
          <Button variant="primary" onClick={() => setPicking(true)}>
            + New {label}
          </Button>
        </>
      }
    >
      {!list.length && (
        <p className="text-sm text-mute">
          Nothing here yet. Start one from a journal topic{format === "carousel" || format === "short" ? ", or a blank one" : ""}.
        </p>
      )}
      {list.map((c) => (
        <CardTile
          key={c.id}
          card={c}
          as={format}
          handle={a.handle}
          onOpen={() => a.openCard(c, format)}
          onDiscard={() => a.discard(c)}
        />
      ))}
      {picking && <JournalTopicPicker a={a} format={format} onClose={() => setPicking(false)} />}
    </Shell>
  );
}

function JournalPage({ a }: { a: HomeActions }) {
  const { entries, error } = useJournalEntries();
  const hasToday = entries?.some((e) => e.date === a.today && e.words > 0);
  return (
    <Shell
      page="journal"
      a={a}
      actions={
        <Button variant="primary" onClick={() => a.writePage(a.today)}>
          {hasToday ? "Continue today's page" : "+ New page"}
        </Button>
      }
    >
      {error && <ErrorNote message={error} />}
      {!entries && !error && <Spinner label="Loading pages…" />}
      {entries?.length === 0 && <p className="text-sm text-mute">No pages yet.</p>}
      {entries
        ?.filter((e) => e.words > 0)
        .map((e) => (
          <Tile
            key={e.date}
            thumb={<JournalThumb preview={e.preview} words={e.words} />}
            title={e.date === a.today ? "Today" : prettyDate(e.date)}
            kind="journal"
            meta={`${e.words}/${WORD_TARGET} words${e.done ? "" : " · unfinished"}`}
            highlight={e.date === a.today}
            onOpen={() => a.writePage(e.date)}
            extra={
              <button onClick={() => a.findSeeds(e.date)} className="mt-1 text-xs text-mute hover:text-ink">
                {e.seeds ? `Seeds (${e.seeds})` : "Find seeds"} →
              </button>
            }
          />
        ))}
    </Shell>
  );
}

function ProgressPage({ a }: { a: HomeActions }) {
  const { entries, error } = useJournalEntries();
  return (
    <Shell page="progress" a={a}>
      {error && <ErrorNote message={error} />}
      {!entries && !error && <Spinner label="Loading…" />}
      {entries && <UnfinishedItems a={a} entries={entries} />}
    </Shell>
  );
}

/** "+ New …": browse your journal library and pick a topic; always creates a fresh draft without touching existing progress. */
function JournalTopicPicker({ a, format, onClose }: { a: HomeActions; format: MakeFormat; onClose: () => void }) {
  const { entries, error } = useJournalEntries();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [seedsByDate, setSeedsByDate] = useState<Record<string, Seed[]>>({});
  const [findingDate, setFindingDate] = useState<string | null>(null);
  const [findError, setFindError] = useState<string | null>(null);

  const pages = (entries ?? []).filter((e) => e.words > 0);
  const activeDate = selectedDate && pages.some((p) => p.date === selectedDate) ? selectedDate : (pages[0]?.date ?? null);
  const activePage = pages.find((p) => p.date === activeDate) ?? null;
  const activeTopics = activePage ? (seedsByDate[activePage.date] ?? activePage.seedList) : [];
  const label = KIND[format].label.toLowerCase();

  async function extractTopics(date: string) {
    setFindingDate(date);
    setFindError(null);
    try {
      const list = await api<Seed[]>("/api/ai/seeds", { body: { date } });
      setSeedsByDate((prev) => ({ ...prev, [date]: list }));
    } catch (e) {
      setFindError((e as Error).message);
    } finally {
      setFindingDate(null);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium">New {label}: choose a topic from your journal</h3>
            <p className="mt-0.5 text-xs text-faint">Starts a new {label} draft. Existing progress in other studios stays untouched.</p>
          </div>
          <button onClick={onClose} className="text-faint hover:text-ink" aria-label="Close">
            ×
          </button>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorNote message={error} />
          </div>
        )}
        {!entries && !error && (
          <div className="mt-6">
            <Spinner label="Loading journal library…" />
          </div>
        )}
        {entries && pages.length === 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-sm text-mute">No journal pages yet. Write a page first, then turn any moment into a {label}.</p>
            <Button
              variant="primary"
              onClick={() => {
                onClose();
                a.writePage(a.today);
              }}
            >
              Write today&apos;s page →
            </Button>
          </div>
        )}

        {entries && pages.length > 0 && activePage && (
          <div className="mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden sm:grid-cols-[200px_1fr]">
            {/* Journal library */}
            <div className="flex min-h-0 flex-col">
              <p className="mb-2 text-xs uppercase tracking-wide text-faint">Journal library</p>
              <ul className="space-y-1.5 overflow-y-auto pr-1">
                {pages.map((p) => {
                  const topicCount = (seedsByDate[p.date] ?? p.seedList).length;
                  const active = p.date === activePage.date;
                  return (
                    <li key={p.date}>
                      <button
                        onClick={() => {
                          setSelectedDate(p.date);
                          setFindError(null);
                        }}
                        className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                          active ? "border-purple/60 bg-purple/5" : "border-line hover:border-ink/25"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium">{p.date === a.today ? "Today" : prettyDate(p.date)}</span>
                          <span className="text-[11px] text-faint">{topicCount ? `${topicCount} topics` : "no topics"}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-mute">{p.preview}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Topics for selected journal */}
            <div className="flex min-h-0 flex-col">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-wide text-faint">
                  Topics · {activePage.date === a.today ? "Today" : prettyDate(activePage.date)}
                </p>
                {activeTopics.length > 0 && (
                  <button
                    onClick={() => void extractTopics(activePage.date)}
                    disabled={findingDate !== null}
                    className="text-xs text-faint hover:text-ink disabled:opacity-40"
                  >
                    Find new topics
                  </button>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                {findingDate === activePage.date && <Spinner label="Reading the page…" />}
                {findError && <ErrorNote message={findError} />}
                {findingDate !== activePage.date && activeTopics.length === 0 && (
                  <div className="rounded-lg border border-dashed border-line p-4">
                    <p className="text-sm text-mute">No topics extracted from this page yet.</p>
                    <Button
                      variant="primary"
                      onClick={() => void extractTopics(activePage.date)}
                      disabled={findingDate !== null}
                      className="mt-3"
                    >
                      Find topics in this page
                    </Button>
                  </div>
                )}
                {findingDate !== activePage.date && activeTopics.length > 0 && (
                  <ul className="space-y-2">
                    {activeTopics.map((s, i) => {
                      const existing = a.cards.filter((c) => sameSeed(c.seed, s));
                      const existingLabels = Array.from(
                        new Set(existing.map((c) => KIND[mainFormat(c) ?? c.lastFormat ?? "draft"].label)),
                      );
                      return (
                        <li key={i}>
                          <button
                            onClick={() => {
                              onClose();
                              a.startNewDraft(s, activePage.date, format);
                            }}
                            className="w-full rounded-lg border border-line p-3 text-left transition-colors hover:border-purple/50 hover:bg-purple/5"
                          >
                            <p className="text-sm font-medium">{s.title}</p>
                            <p className="mt-1 line-clamp-2 text-xs italic text-mute">“{s.quote}”</p>
                            {existingLabels.length > 0 && (
                              <p className="mt-1.5 text-[11px] text-faint">
                                Already in {existingLabels.join(", ")} · starts a new {label} draft
                              </p>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {(format === "carousel" || format === "short") && (
          <div className="mt-4 border-t border-line pt-3">
            <button
              onClick={() => {
                onClose();
                a.newBlank(format);
              }}
              className="text-xs text-mute hover:text-ink"
            >
              Or start a blank {label} (no topic, no AI) →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
