"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { TrackerDay } from "@/lib/logic";
import type { Card, Pronoun, Settings, Tone } from "@/lib/types";
import Board from "./Board";
import CreateView from "./CreateView";
import SettingsView from "./SettingsView";
import SilenceMode from "./SilenceMode";
import CarouselStudio from "./studio/CarouselStudio";
import ShortStudio from "./studio/ShortStudio";
import { ErrorNote, Segmented } from "./ui";

type Tab = "write" | "create" | "board" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "write", label: "Silence Mode" },
  { id: "create", label: "Create" },
  { id: "board", label: "Board" },
  { id: "settings", label: "Settings" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("create");
  const [journal, setJournal] = useState<{ today: string; text: string } | null>(null);
  const [tracker, setTracker] = useState<TrackerDay[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [seedsRequest, setSeedsRequest] = useState(0);
  const [incoming, setIncoming] = useState<{ card: Card; nonce: number } | null>(null);
  const [studio, setStudio] = useState<{ kind: "carousel" | "short"; cardId: string } | null>(null);
  const cardsRef = useRef<Card[]>([]);
  const studioSave = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Promise.all([
      api<{ today: string; text: string; tracker: TrackerDay[] }>("/api/journal"),
      api<Settings>("/api/settings"),
      api<Card[]>("/api/board"),
    ])
      .then(([j, s, c]) => {
        setJournal({ today: j.today, text: j.text });
        setTracker(j.tracker);
        setSettings(s);
        setCards(c);
        // Start the morning in Silence Mode if today's page is still empty.
        if (!j.text.trim()) setTab("write");
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  const saveCards = useCallback((next: Card[]) => {
    cardsRef.current = next;
    setCards(next);
    api("/api/board", { method: "PUT", body: next }).catch((e: Error) => setError(e.message));
  }, []);

  /** Studio edits: update one card now, save the board shortly after (edits come fast while dragging). */
  const updateCard = useCallback((id: string, patch: Partial<Card>) => {
    const next = cardsRef.current.map((c) => (c.id === id ? { ...c, ...patch } : c));
    cardsRef.current = next;
    setCards(next);
    if (studioSave.current) clearTimeout(studioSave.current);
    studioSave.current = setTimeout(() => {
      studioSave.current = null;
      api("/api/board", { method: "PUT", body: cardsRef.current }).catch((e: Error) => setError(e.message));
    }, 600);
  }, []);

  const closeStudio = useCallback(() => {
    if (studioSave.current) {
      clearTimeout(studioSave.current);
      studioSave.current = null;
      api("/api/board", { method: "PUT", body: cardsRef.current }).catch((e: Error) => setError(e.message));
    }
    setStudio(null);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    api<Settings>("/api/settings", { method: "PUT", body: patch })
      .then(setSettings)
      .catch((e: Error) => setError(e.message));
  }, []);

  const onTracker = useCallback((t: TrackerDay[]) => setTracker(t), []);

  if (error && !settings) {
    return (
      <main className="p-8">
        <ErrorNote message={error} />
      </main>
    );
  }
  if (!journal || !settings) return <main className="p-8 text-sm text-mute">Loading…</main>;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold tracking-tight">Life-First Content OS</h1>
          <p className="text-xs text-faint">Document life, not as content.</p>
        </div>
        <nav className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === t.id ? "bg-ink/10 text-ink" : "text-mute hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-1.5" title="Morning pages, last 7 days">
          {tracker.map((d) => (
            <span
              key={d.date}
              title={`${d.date}${d.done ? " · done" : ""}`}
              className={`h-2 w-2 rounded-full ${d.done ? "bg-sage" : "bg-line"}`}
            />
          ))}
          <span className="ml-1 text-xs text-faint">{tracker.filter((d) => d.done).length}/7 mornings</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Segmented<Tone>
            label="Tone"
            value={settings.tone}
            onChange={(tone) => updateSettings({ tone })}
            options={[
              { value: "indo-english", label: "Indo-English" },
              { value: "full-english", label: "Full English" },
              { value: "casual-indo", label: "Casual Indo" },
            ]}
          />
          <Segmented<Pronoun>
            label="Pronouns"
            value={settings.pronoun}
            disabled={settings.tone === "full-english"}
            onChange={(pronoun) => updateSettings({ pronoun })}
            options={[
              { value: "gue", label: "gue/lo" },
              { value: "aku", label: "aku/kamu" },
            ]}
          />
        </div>
      </header>

      {error && (
        <div className="px-4 pt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {tab === "write" && (
        <SilenceMode
          key={journal.today}
          date={journal.today}
          initialText={journal.text}
          onTracker={onTracker}
          onText={(text) => setJournal((j) => (j ? { ...j, text } : j))}
          onExit={() => setTab("create")}
          onFindSeeds={() => {
            setSeedsRequest((n) => n + 1);
            setTab("create");
          }}
        />
      )}

      {/* Create stays mounted so seeds, hooks and scripts survive tab switches. */}
      <div className={tab === "create" ? "flex min-h-0 flex-1" : "hidden"}>
        <CreateView
          date={journal.today}
          cards={cards}
          saveCards={saveCards}
          replaceCards={(next) => {
            cardsRef.current = next;
            setCards(next);
          }}
          openStudio={(kind, cardId) => setStudio({ kind, cardId })}
          seedsRequest={seedsRequest}
          incoming={incoming}
        />
      </div>

      {tab === "board" && (
        <Board
          today={journal.today}
          cards={cards}
          saveCards={saveCards}
          openStudio={(kind, cardId) => setStudio({ kind, cardId })}
          openInCreate={(card) => {
            setIncoming({ card, nonce: Date.now() });
            setTab("create");
          }}
        />
      )}

      {tab === "settings" && <SettingsView settings={settings} update={updateSettings} />}

      {studio && (
        <StudioHost studio={studio} cards={cards} handle={settings.handle} onChange={updateCard} onClose={closeStudio} />
      )}
    </div>
  );
}

function StudioHost(props: {
  studio: { kind: "carousel" | "short"; cardId: string };
  cards: Card[];
  handle: string;
  onChange: (id: string, patch: Partial<Card>) => void;
  onClose: () => void;
}) {
  const card = props.cards.find((c) => c.id === props.studio.cardId);
  if (props.studio.kind === "carousel" && card?.carousel) {
    return (
      <CarouselStudio
        key={card.id}
        title={card.seed.title}
        doc={card.carousel}
        handle={props.handle}
        series={card.series}
        onChange={(carousel) => props.onChange(card.id, { carousel })}
        onClose={props.onClose}
      />
    );
  }
  if (props.studio.kind === "short" && card?.short) {
    return (
      <ShortStudio
        key={card.id}
        title={card.seed.title}
        doc={card.short}
        handle={props.handle}
        series={card.series}
        onChange={(short) => props.onChange(card.id, { short })}
        onClose={props.onClose}
      />
    );
  }
  return null;
}
