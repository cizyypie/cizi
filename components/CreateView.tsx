"use client";

import { useCallback, useEffect, useImperativeHandle, useState, type Ref } from "react";
import { api } from "@/lib/api";
import { EDITED_FORMATS, createDraftCard, hasFormat, sameSeed, shouldAutoMake, withHook } from "@/lib/progress";
import { SERIES } from "@/lib/series";
import type { Card, Hook, MakeFormat, Seed, SeriesId } from "@/lib/types";
import { prettyDate } from "./home/shared";
import MakePanel from "./MakePanel";
import { Button, ErrorNote, Panel, Spinner } from "./ui";

const KIND_LABEL: Record<Seed["kind"], string> = {
  "tiny-happiness": "tiny happiness",
  "just-learned": "just learned",
  "honest-struggle": "honest struggle",
  other: "moment",
};

const HOOK_LABEL: Record<Hook["type"], string> = {
  "deep-question": "Deep question",
  "relatable-callout": "Relatable callout",
  "honest-confession": "Honest confession",
};

/** Where you were in Create, so closing and reopening the app lands you back there. */
const PLACE_KEY = "life-first.create.v1";
interface Place {
  seedDate: string;
  cardId?: string;
  format: MakeFormat;
}

function readPlace(today: string): Place {
  const fallback: Place = { seedDate: today, format: "broll" };
  if (typeof window === "undefined") return fallback;
  try {
    const saved = JSON.parse(window.localStorage.getItem(PLACE_KEY) ?? "null") as Partial<Place> | null;
    return { seedDate: saved?.seedDate ?? today, cardId: saved?.cardId, format: saved?.format ?? "broll" };
  } catch {
    return fallback;
  }
}

type Job = { loading: boolean; error?: string; cardId?: string };

/** What other tabs can ask Create to do. `format` picks the format to make (e.g. from a studio's "+ New"). */
export interface CreateHandle {
  /** Show that page's saved seeds, or find them. */
  openSeeds: (date: string, format?: MakeFormat) => void;
  /** Continue a card where it was left. */
  resume: (cardId: string, format?: MakeFormat) => void;
  /** Always start a brand-new draft from a journal topic without touching existing cards. */
  startNewDraft: (seed: Seed, date: string, format: MakeFormat) => void;
}

export default function CreateView(props: {
  today: string;
  cards: Card[];
  addCard: (card: Card) => void;
  /** `touch: false` for changes that aren't edits (e.g. which tab you looked at). */
  patchCard: (id: string, patch: Partial<Card>, touch?: boolean) => void;
  /** Puts a card the server already saved into the local list. */
  mergeCard: (card: Card) => void;
  /** Resolves once every board save so far has reached the server. */
  whenSaved: () => Promise<unknown>;
  handleRef: Ref<CreateHandle>;
  openStudio: (kind: "carousel" | "short", cardId: string) => void;
}) {
  const { today, cards, addCard, patchCard, mergeCard, whenSaved } = props;
  const [place, setPlace] = useState<Place>(() => readPlace(today));
  const { seedDate, cardId, format } = place;
  const go = useCallback((patch: Partial<Place>) => setPlace((p) => ({ ...p, ...patch })), []);

  useEffect(() => {
    window.localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  }, [place]);

  // Seeds for the page being worked on: saved ones are shown again, never re-generated on their own.
  const [seeds, setSeeds] = useState<{ date: string; list: Seed[] | null } | null>(null);
  const [seedsJob, setSeedsJob] = useState<Job>({ loading: false });
  const seedsLoaded = seeds?.date === seedDate;
  const seedList = seedsLoaded ? (seeds.list ?? []) : [];

  useEffect(() => {
    let live = true;
    api<{ date: string; seeds: Seed[] | null }>(`/api/seeds?date=${seedDate}`)
      .then((r) => live && setSeeds({ date: r.date, list: r.seeds }))
      .catch((e: Error) => live && setSeedsJob({ loading: false, error: e.message }));
    return () => {
      live = false;
    };
  }, [seedDate]);

  const findSeeds = useCallback(async (date: string) => {
    setSeedsJob({ loading: true });
    try {
      const list = await api<Seed[]>("/api/ai/seeds", { body: { date } });
      setSeeds({ date, list });
      setSeedsJob({ loading: false });
    } catch (e) {
      setSeedsJob({ loading: false, error: (e as Error).message });
    }
  }, []);

  /** Show a page's seeds: the saved ones if there are any, otherwise find them now. */
  const openSeeds = useCallback(
    async (date: string, f?: MakeFormat) => {
      go({ seedDate: date, ...(f ? { format: f } : {}) });
      try {
        const r = await api<{ seeds: Seed[] | null }>(`/api/seeds?date=${date}`);
        if (r.seeds?.length) setSeeds({ date, list: r.seeds });
        else await findSeeds(date);
      } catch (e) {
        setSeedsJob({ loading: false, error: (e as Error).message });
      }
    },
    [go, findSeeds],
  );

  const current = cards.find((c) => c.id === cardId) ?? null;
  const meaning = current?.meaning ?? null;
  const hook = current?.hook ?? null;

  const [meaningJob, setMeaningJob] = useState<Job>({ loading: false });
  const [makeJob, setMakeJob] = useState<Job & { format?: MakeFormat }>({ loading: false });

  function select(card: Card, f?: MakeFormat) {
    go({
      cardId: card.id,
      format: f ?? card.lastFormat ?? format,
      ...(card.seedDate ? { seedDate: card.seedDate } : {}),
    });
  }

  async function loadMeaning(card: Card, series?: SeriesId) {
    setMeaningJob({ loading: true, cardId: card.id });
    try {
      const m = await api<NonNullable<Card["meaning"]>>("/api/ai/meaning", { body: { seed: card.seed, series } });
      patchCard(card.id, { meaning: m });
      setMeaningJob({ loading: false });
    } catch (e) {
      setMeaningJob({ loading: false, error: (e as Error).message, cardId: card.id });
    }
  }

  async function make(card: Card, h: Hook, f: MakeFormat) {
    if (!card.meaning) return;
    setMakeJob({ loading: true, cardId: card.id, format: f });
    try {
      await whenSaved();
      const res = await api<{ card: Card }>("/api/ai/make", {
        body: { format: f, seed: card.seed, meaning: card.meaning, hook: h, cardId: card.id },
      });
      mergeCard(res.card);
      setMakeJob({ loading: false });
    } catch (e) {
      setMakeJob({ loading: false, error: (e as Error).message, cardId: card.id, format: f });
    }
  }

  /** Continue a card; with a format, also write that format if it's missing and the hook is chosen. */
  function resumeCard(card: Card, f?: MakeFormat) {
    select(card, f);
    if (!card.meaning) void loadMeaning(card, card.series);
    else if (f && card.hook && !makeJob.loading && shouldAutoMake(card, f, card.hook.text)) void make(card, card.hook, f);
  }

  /** Always create a brand-new draft card (never touches existing progress for this topic). */
  function startNewDraft(seed: Seed, date: string, f?: MakeFormat) {
    const card = createDraftCard({ seed, date, format: f });
    addCard(card);
    select(card, f);
    void loadMeaning(card);
  }

  function pickSeed(seed: Seed, date = seedDate, f?: MakeFormat) {
    const matching = cards.filter((c) => sameSeed(c.seed, seed));
    const existing = matching.find((c) => c.id === cardId) ?? matching[0];
    if (existing) {
      resumeCard(existing, f);
      return;
    }
    // Starting on a seed keeps a draft, so its meaning and hooks are still here next time.
    startNewDraft(seed, date, f);
  }

  useImperativeHandle(props.handleRef, () => ({
    openSeeds: (date, f) => void openSeeds(date, f),
    resume: (id, f) => {
      const card = cards.find((c) => c.id === id);
      if (card) resumeCard(card, f);
    },
    startNewDraft: (seed, date, f) => startNewDraft(seed, date, f),
  }));

  function pickHook(h: Hook) {
    if (!current) return;
    const patch = withHook(current, h);
    const next = { ...current, ...patch };
    patchCard(current.id, patch);
    if (shouldAutoMake(next, format, h.text)) void make(next, h, format);
  }

  function pickFormat(f: MakeFormat) {
    go({ format: f });
    if (!current) return;
    if (current.lastFormat !== f) patchCard(current.id, { lastFormat: f }, false);
    if (hook && !makeJob.loading && shouldAutoMake(current, f, hook.text)) void make(current, hook, f);
  }

  function regenerate() {
    if (!current || !hook) return;
    if (EDITED_FORMATS.includes(format) && hasFormat(current, format)) {
      const what = format === "carousel" ? "carousel" : "short video";
      if (!window.confirm(`Replace your ${what} with a new one? Your edits to it will be lost.`)) return;
    }
    void make(current, hook, format);
  }

  async function expandLongForm() {
    if (!current) return;
    setMakeJob({ loading: true, cardId: current.id, format: "reel" });
    try {
      await whenSaved();
      const res = await api<{ card: Card }>("/api/ai/longform", { body: { cardId: current.id } });
      mergeCard(res.card);
      setMakeJob({ loading: false });
    } catch (e) {
      setMakeJob({ loading: false, error: (e as Error).message, cardId: current.id, format: "reel" });
    }
  }

  function toggleStar(seed: Seed) {
    const matching = cards.filter((c) => sameSeed(c.seed, seed));
    const existing = matching.find((c) => c.id === cardId) ?? matching[0];
    if (!existing) {
      addCard({ ...createDraftCard({ seed, date: seedDate }), draft: false });
    } else if (existing.draft) {
      patchCard(existing.id, { draft: false });
    } else if (existing.column === "seeds") {
      // Off the board, but the meaning and hooks stay in "In progress".
      patchCard(existing.id, { draft: true });
    }
  }

  const savedSeeds = cards.filter((c) => c.column === "seeds" && !c.draft && !seedList.some((s) => sameSeed(s, c.seed)));
  const meaningBusy = meaningJob.loading && meaningJob.cardId === current?.id;
  const meaningError = !meaningJob.loading && meaningJob.error && meaningJob.cardId === current?.id ? meaningJob.error : undefined;
  const makeForThis = makeJob.cardId === current?.id && makeJob.format === format;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_1fr_1.3fr]">
      {/* 1 · Seeds */}
      <Panel
        step="1"
        title={seedDate === today ? "Seeds" : `Seeds · ${prettyDate(seedDate)}`}
        action={
          <div className="flex items-center gap-2">
            {seedDate !== today && (
              <button onClick={() => go({ seedDate: today })} className="text-xs text-faint hover:text-ink">
                Today
              </button>
            )}
            <Button
              onClick={() => findSeeds(seedDate)}
              disabled={seedsJob.loading || !seedsLoaded}
              variant={seedList.length ? "ghost" : "primary"}
            >
              {seedList.length ? "Regenerate" : "Find Content Seeds"}
            </Button>
          </div>
        }
      >
        {seedsJob.loading && <Spinner label="Reading the page…" />}
        {seedsJob.error && <ErrorNote message={seedsJob.error} />}
        {seedsLoaded && !seedsJob.loading && !seedList.length && !seedsJob.error && (
          <p className="text-sm text-mute">
            Write your morning pages, then find the small moments in them. Paragraphs starting with{" "}
            <code className="font-mono text-ink">{"//"}</code> are never sent.
          </p>
        )}
        <ul className="space-y-2">
          {seedList.map((seed, i) => {
            const matching = cards.filter((c) => sameSeed(c.seed, seed));
            const activeCard = matching.find((c) => c.id === cardId);
            const card = activeCard ?? matching[0];
            const starred = Boolean(card && !card.draft);
            const active = Boolean(activeCard);
            return (
              <li key={i}>
                <div
                  className={`group rounded-lg border p-3 transition-colors ${
                    active ? "border-purple/60 bg-purple/5" : "border-line hover:border-ink/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button onClick={() => pickSeed(seed)} className="text-left">
                      <p className="text-sm font-medium">{seed.title}</p>
                      <p className="mt-1 text-sm italic text-mute">“{seed.quote}”</p>
                      <p className="mt-2 text-xs text-faint">
                        {KIND_LABEL[seed.kind]} · {seed.why}
                      </p>
                      {matching.length > 1 ? (
                        <p className="mt-1 text-xs text-sage">{matching.length} drafts from this topic</p>
                      ) : (
                        card?.meaning && !active && <p className="mt-1 text-xs text-sage">started · pick up where you left it</p>
                      )}
                    </button>
                    <button
                      onClick={() => toggleStar(seed)}
                      title={starred ? "On the board" : "Save to board"}
                      className={`text-lg leading-none ${starred ? "text-purple" : "text-faint hover:text-ink"}`}
                    >
                      {starred ? "★" : "☆"}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {savedSeeds.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs uppercase tracking-wide text-faint">Saved seeds</p>
            <ul className="space-y-1">
              {savedSeeds.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => resumeCard(c)}
                    className={`w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-ink/5 ${
                      cardId === c.id ? "text-purple" : "text-mute"
                    }`}
                  >
                    ★ {c.seed.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      {/* 2 · Meaning */}
      <Panel
        step="2"
        title="Meaning"
        action={
          current && (
            <Button onClick={() => loadMeaning(current, meaning?.series)} disabled={meaningBusy}>
              {meaning ? "Regenerate" : "Find meaning"}
            </Button>
          )
        }
      >
        {!current && <p className="text-sm text-mute">Pick a seed.</p>}
        {current && !seedList.some((s) => sameSeed(s, current.seed)) && (
          <p className="mb-4 text-sm font-medium">{current.seed.title}</p>
        )}
        {meaningBusy && <Spinner label="Finding how this helps someone…" />}
        {meaningError && <ErrorNote message={meaningError} />}
        {meaning && current && !meaningBusy && (
          <div className="space-y-5">
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-faint">Series</span>
              <select
                value={meaning.series}
                onChange={(e) => loadMeaning(current, e.target.value as SeriesId)}
                className="mt-1 w-full rounded-md border border-line bg-surface px-2 py-1.5 text-sm"
              >
                {SERIES.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="text-xs uppercase tracking-wide text-faint">How this helps someone</p>
              <p className="mt-1 text-sm leading-6">{meaning.helpsSomeone}</p>
            </div>
            <div>
              <p className="mb-2 text-xs uppercase tracking-wide text-faint">Pick a hook</p>
              <ul className="space-y-2">
                {meaning.hooks.map((h) => (
                  <li key={h.type}>
                    <button
                      onClick={() => pickHook(h)}
                      disabled={makeJob.loading}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        hook?.text === h.text ? "border-purple/60 bg-purple/5" : "border-line hover:border-ink/20"
                      }`}
                    >
                      <p className="text-xs text-faint">{HOOK_LABEL[h.type]}</p>
                      <p className="mt-1 text-[15px] font-medium leading-snug">{h.text}</p>
                    </button>
                  </li>
                ))}
              </ul>
              {hook && !meaning.hooks.some((h) => h.text === hook.text) && (
                <p className="mt-3 text-xs text-faint">Your chosen hook: “{hook.text}”</p>
              )}
            </div>
          </div>
        )}
      </Panel>

      {/* 3 · Make it */}
      <MakePanel
        hook={hook}
        format={format}
        onFormat={pickFormat}
        card={current}
        state={makeForThis ? makeJob : { loading: false }}
        busyElsewhere={makeJob.loading && !makeForThis}
        onRegenerate={regenerate}
        onExpand={expandLongForm}
        openStudio={props.openStudio}
      />
    </div>
  );
}
