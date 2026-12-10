"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { SERIES } from "@/lib/series";
import type { Card, Hook, MakeFormat, Meaning, Seed, SeriesId } from "@/lib/types";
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

function sameSeed(a: Seed, b: Seed) {
  return a.title === b.title && a.quote === b.quote;
}

export default function CreateView(props: {
  date: string;
  cards: Card[];
  saveCards: (cards: Card[]) => void;
  replaceCards: (cards: Card[]) => void;
  /** Bumped when Silence Mode asks for seeds. */
  seedsRequest: number;
  /** Set when the board opens a saved seed here. */
  incoming: { card: Card; nonce: number } | null;
  openStudio: (kind: "carousel" | "short", cardId: string) => void;
}) {
  const { date, cards, saveCards, replaceCards } = props;
  const [seeds, setSeeds] = useState<Seed[]>([]);
  const [seedsState, setSeedsState] = useState<{ loading: boolean; error?: string }>({ loading: false });

  const [selected, setSelected] = useState<{ seed: Seed; cardId?: string } | null>(null);
  const [meaning, setMeaning] = useState<Meaning | null>(null);
  const [meaningState, setMeaningState] = useState<{ loading: boolean; error?: string }>({ loading: false });

  const [hook, setHook] = useState<Hook | null>(null);
  const [format, setFormat] = useState<MakeFormat>("broll");
  /** Formats already written for the current hook. */
  const [made, setMade] = useState<Partial<Record<MakeFormat, boolean>>>({});
  const [makeState, setMakeState] = useState<{ loading: boolean; error?: string }>({ loading: false });
  const current = cards.find((c) => c.id === selected?.cardId) ?? null;

  const findSeeds = useCallback(async () => {
    setSeedsState({ loading: true });
    try {
      setSeeds(await api<Seed[]>("/api/ai/seeds", { body: { date } }));
      setSeedsState({ loading: false });
    } catch (e) {
      setSeedsState({ loading: false, error: (e as Error).message });
    }
  }, [date]);

  // Silence Mode → "Find Content Seeds" lands here and runs immediately.
  const lastRequest = useRef(0);
  useEffect(() => {
    if (props.seedsRequest > lastRequest.current) {
      lastRequest.current = props.seedsRequest;
      void findSeeds();
    }
  }, [props.seedsRequest, findSeeds]);

  async function loadMeaning(seed: Seed, series?: SeriesId) {
    setMeaning(null);
    setHook(null);
    setMade({});
    setMakeState({ loading: false });
    setMeaningState({ loading: true });
    try {
      setMeaning(await api<Meaning>("/api/ai/meaning", { body: { seed, series } }));
      setMeaningState({ loading: false });
    } catch (e) {
      setMeaningState({ loading: false, error: (e as Error).message });
    }
  }

  function pickSeed(seed: Seed, cardId?: string) {
    const starred = cardId ?? cards.find((c) => sameSeed(c.seed, seed))?.id;
    setSelected({ seed, cardId: starred });
    void loadMeaning(seed);
  }

  // Board → "Open in Create".
  const lastIncoming = useRef(0);
  useEffect(() => {
    const inc = props.incoming;
    if (!inc || inc.nonce <= lastIncoming.current) return;
    lastIncoming.current = inc.nonce;
    setSelected({ seed: inc.card.seed, cardId: inc.card.id });
    void loadMeaning(inc.card.seed, inc.card.series);
  }, [props.incoming]);

  async function make(h: Hook, f: MakeFormat) {
    if (!selected || !meaning) return;
    setMakeState({ loading: true });
    try {
      const res = await api<{ card: Card; cards: Card[] }>("/api/ai/make", {
        body: { format: f, seed: selected.seed, meaning, hook: h, cardId: selected.cardId },
      });
      replaceCards(res.cards);
      setSelected({ seed: selected.seed, cardId: res.card.id });
      setMade((m) => ({ ...m, [f]: true }));
      setMakeState({ loading: false });
    } catch (e) {
      setMakeState({ loading: false, error: (e as Error).message });
    }
  }

  function pickHook(h: Hook) {
    setHook(h);
    setMade({});
    void make(h, format);
  }

  function pickFormat(f: MakeFormat) {
    setFormat(f);
    if (hook && !made[f] && !makeState.loading) void make(hook, f);
  }

  async function expandLongForm() {
    if (!current) return;
    setMakeState({ loading: true });
    try {
      const res = await api<{ card: Card; cards: Card[] }>("/api/ai/longform", { body: { cardId: current.id } });
      replaceCards(res.cards);
      setMakeState({ loading: false });
    } catch (e) {
      setMakeState({ loading: false, error: (e as Error).message });
    }
  }

  function toggleStar(seed: Seed) {
    const existing = cards.find((c) => sameSeed(c.seed, seed));
    if (existing) {
      if (existing.column !== "seeds") return; // already in progress on the board; keep it
      saveCards(cards.filter((c) => c.id !== existing.id));
      if (selected?.cardId === existing.id) setSelected({ seed, cardId: undefined });
    } else {
      const card: Card = {
        id: crypto.randomUUID(),
        seed,
        column: "seeds",
        format: "Short-Form",
        createdAt: new Date().toISOString(),
      };
      saveCards([...cards, card]);
      if (selected && sameSeed(selected.seed, seed)) setSelected({ seed, cardId: card.id });
    }
  }

  const savedSeeds = cards.filter((c) => c.column === "seeds" && !seeds.some((s) => sameSeed(s, c.seed)));

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_1fr_1.3fr]">
      {/* 1 · Seeds */}
      <Panel
        step="1"
        title="Seeds"
        action={
          <Button onClick={findSeeds} disabled={seedsState.loading} variant={seeds.length ? "ghost" : "primary"}>
            {seeds.length ? "Regenerate" : "Find Content Seeds"}
          </Button>
        }
      >
        {seedsState.loading && <Spinner label="Reading today's page…" />}
        {seedsState.error && <ErrorNote message={seedsState.error} />}
        {!seedsState.loading && !seeds.length && !seedsState.error && (
          <p className="text-sm text-mute">
            Write your morning pages, then find the small moments in them. Paragraphs starting with{" "}
            <code className="font-mono text-ink">{"//"}</code> are never sent.
          </p>
        )}
        <ul className="space-y-2">
          {seeds.map((seed, i) => {
            const starred = cards.some((c) => sameSeed(c.seed, seed));
            const active = selected && sameSeed(selected.seed, seed);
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
                    </button>
                    <button
                      onClick={() => toggleStar(seed)}
                      title={starred ? "Saved to board" : "Save to board"}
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
                    onClick={() => pickSeed(c.seed, c.id)}
                    className={`w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-ink/5 ${
                      selected?.cardId === c.id ? "text-purple" : "text-mute"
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
          selected && (
            <Button onClick={() => loadMeaning(selected.seed, meaning?.series)} disabled={meaningState.loading}>
              Regenerate
            </Button>
          )
        }
      >
        {!selected && <p className="text-sm text-mute">Pick a seed.</p>}
        {meaningState.loading && <Spinner label="Finding how this helps someone…" />}
        {meaningState.error && <ErrorNote message={meaningState.error} />}
        {meaning && selected && (
          <div className="space-y-5">
            <label className="block">
              <span className="text-xs uppercase tracking-wide text-faint">Series</span>
              <select
                value={meaning.series}
                onChange={(e) => loadMeaning(selected.seed, e.target.value as SeriesId)}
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
                      disabled={makeState.loading}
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
            </div>
          </div>
        )}
      </Panel>

      {/* 3 · Make it */}
      <MakePanel
        hook={hook}
        format={format}
        onFormat={pickFormat}
        card={hook && made[format] ? current : null}
        state={makeState}
        onRegenerate={() => hook && make(hook, format)}
        onExpand={expandLongForm}
        openStudio={props.openStudio}
      />
    </div>
  );
}
