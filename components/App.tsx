"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { CanvaStatus } from "@/lib/canva";
import { blankCarousel, blankShort } from "@/lib/docs";
import type { TrackerDay } from "@/lib/logic";
import {
  goBack,
  HOME_LOCATION,
  INITIAL_NAV,
  isHomeLocation,
  lastLocation,
  locationLabel,
  navigateTo,
  type HomePage,
  type NavLocation,
  type NavState,
  type Tab,
} from "@/lib/nav";
import { cardTitle, mainFormat } from "@/lib/progress";
import type { Card, MakeFormat, Pronoun, Seed, Settings, Tone } from "@/lib/types";
import Board from "./Board";
import CreateView, { type CreateHandle } from "./CreateView";
import Home, { type HomeActions } from "./home/Home";
import StudioPage from "./home/StudioPage";
import SettingsView from "./SettingsView";
import SilenceMode from "./SilenceMode";
import CarouselStudio from "./studio/CarouselStudio";
import ShortStudio from "./studio/ShortStudio";
import { ErrorNote, Segmented } from "./ui";

const TABS: { id: Tab; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "write", label: "Silence Mode" },
  { id: "create", label: "Create" },
  { id: "board", label: "Board" },
  { id: "settings", label: "Settings" },
];

export default function App() {
  // Always open on Home: unfinished pages and content first.
  const [nav, setNav] = useState<NavState>(INITIAL_NAV);
  const tab = nav.current.tab;
  const homePage = nav.current.homePage;
  const [today, setToday] = useState<string | null>(null);
  /** Pages opened this session, so leaving Silence Mode and coming back never shows stale text. */
  const [pages, setPages] = useState<Record<string, string>>({});
  const [writeDate, setWriteDate] = useState<string | null>(null);
  const [tracker, setTracker] = useState<TrackerDay[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [canva, setCanva] = useState<CanvaStatus | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [error, setError] = useState<string | null>(null);
  const createRef = useRef<CreateHandle>(null);
  const [studio, setStudio] = useState<{ kind: "carousel" | "short"; cardId: string } | null>(null);
  const cardsRef = useRef<Card[]>([]);
  const studioSave = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Board saves run one after another, each sending the latest list. */
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const refreshCanva = useCallback(() => {
    api<CanvaStatus>("/api/canva/status")
      .then(setCanva)
      .catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([
      api<{ today: string; text: string; tracker: TrackerDay[] }>("/api/journal"),
      api<Settings>("/api/settings"),
      api<Card[]>("/api/board"),
    ])
      .then(([j, s, c]) => {
        setToday(j.today);
        setPages({ [j.today]: j.text });
        setWriteDate(j.today);
        setTracker(j.tracker);
        setSettings(s);
        setCards(c);

        const params = new URLSearchParams(window.location.search);
        const canvaErr = params.get("canva_error");
        const canvaOk = params.get("canva");
        if (canvaErr || canvaOk) {
          if (canvaErr) setError(`Canva: ${canvaErr}`);
          if (canvaOk === "connected") setNav((prev) => navigateTo(prev, { tab: "settings", homePage: "home" }));
          window.history.replaceState({}, "", window.location.pathname);
        }
      })
      .catch((e: Error) => setError(e.message));
    refreshCanva();
  }, [refreshCanva]);

  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  const putBoard = useCallback(() => {
    const p = saving.current
      .then(() => api("/api/board", { method: "PUT", body: cardsRef.current }))
      .catch((e: Error) => setError(e.message));
    saving.current = p;
    return p;
  }, []);

  const setLocal = useCallback((next: Card[]) => {
    cardsRef.current = next;
    setCards(next);
  }, []);

  const saveCards = useCallback(
    (next: Card[]) => {
      setLocal(next);
      void putBoard();
    },
    [setLocal, putBoard],
  );

  const addCard = useCallback(
    (card: Card) => {
      saveCards([...cardsRef.current, card]);
    },
    [saveCards],
  );

  const patchCard = useCallback(
    (id: string, patch: Partial<Card>, touch = true) => {
      const stamp = touch ? { updatedAt: new Date().toISOString() } : {};
      saveCards(cardsRef.current.map((c) => (c.id === id ? { ...c, ...patch, ...stamp } : c)));
    },
    [saveCards],
  );

  /** A card the server already saved (after the AI wrote something). */
  const mergeCard = useCallback(
    (card: Card) => {
      const list = cardsRef.current;
      setLocal(list.some((c) => c.id === card.id) ? list.map((c) => (c.id === card.id ? card : c)) : [...list, card]);
    },
    [setLocal],
  );

  const whenSaved = useCallback(() => {
    if (studioSave.current) {
      clearTimeout(studioSave.current);
      studioSave.current = null;
      void putBoard();
    }
    return saving.current;
  }, [putBoard]);

  /** Studio edits: update one card now, save the board shortly after (edits come fast while dragging). */
  const updateCard = useCallback(
    (id: string, patch: Partial<Card>) => {
      const updatedAt = new Date().toISOString();
      setLocal(cardsRef.current.map((c) => (c.id === id ? { ...c, ...patch, updatedAt } : c)));
      if (studioSave.current) clearTimeout(studioSave.current);
      studioSave.current = setTimeout(() => {
        studioSave.current = null;
        void putBoard();
      }, 600);
    },
    [setLocal, putBoard],
  );

  const navigate = useCallback((next: NavLocation) => {
    setNav((s) => navigateTo(s, next));
  }, []);

  const handleGoBack = useCallback(() => {
    setNav((s) => goBack(s));
  }, []);

  const handleGoHome = useCallback(() => {
    setNav((s) => navigateTo(s, HOME_LOCATION));
  }, []);

  const closeStudio = useCallback(() => {
    void whenSaved();
    setStudio(null);
  }, [whenSaved]);

  const closeStudioToHome = useCallback(() => {
    void whenSaved();
    setStudio(null);
    setNav((s) => navigateTo(s, HOME_LOCATION));
  }, [whenSaved]);

  const closeStudioToSettings = useCallback(() => {
    void whenSaved();
    setStudio(null);
    setNav((s) => navigateTo(s, { tab: "settings", homePage: "home" }));
  }, [whenSaved]);

  const continueInCanva = useCallback(
    async (cardId: string, kind: "carousel" | "short", forceNew = false) => {
      const existing = cardsRef.current.find((c) => c.id === cardId)?.canva?.[kind];
      if (existing && !forceNew) {
        window.open(existing.editUrl, "_blank", "noopener,noreferrer");
        return;
      }
      // Open synchronously inside the click gesture so browsers don't block the popup while Canva imports.
      const popup = window.open("", "_blank");
      try {
        await whenSaved();
        const res = await api<{ designId: string; editUrl: string; card: Card }>("/api/canva/continue", {
          body: { cardId, kind, forceNew },
        });
        if (res.card) mergeCard(res.card);
        if (popup && !popup.closed) {
          popup.location.href = res.editUrl;
        } else {
          window.open(res.editUrl, "_blank", "noopener,noreferrer");
        }
      } catch (err) {
        if (popup && !popup.closed) popup.close();
        throw err;
      }
    },
    [whenSaved, mergeCard],
  );

  /** Silence Mode for any day's page (today, or an unfinished one from the Journal list). */
  const openWriting = useCallback(
    (date: string) => {
      if (date in pages) {
        setWriteDate(date);
        navigate({ tab: "write", homePage: "home", writeDate: date });
        return;
      }
      api<{ text: string }>(`/api/journal?date=${date}`)
        .then((j) => {
          setPages((p) => ({ ...p, [date]: j.text }));
          setWriteDate(date);
          navigate({ tab: "write", homePage: "home", writeDate: date });
        })
        .catch((e: Error) => setError(e.message));
    },
    [pages, navigate],
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    api<Settings>("/api/settings", { method: "PUT", body: patch })
      .then(setSettings)
      .catch((e: Error) => setError(e.message));
  }, []);

  const onTracker = useCallback((t: TrackerDay[]) => setTracker(t), []);

  const toCreate = useCallback(
    (run: (c: CreateHandle) => void) => {
      navigate({ tab: "create", homePage: "home" });
      if (createRef.current) run(createRef.current);
    },
    [navigate],
  );

  const openCard = useCallback(
    (card: Card, as?: MakeFormat) => {
      const f = as ?? mainFormat(card) ?? card.lastFormat;
      if ((f === "carousel" && card.carousel) || (f === "short" && card.short)) setStudio({ kind: f, cardId: card.id });
      else toCreate((c) => c.resume(card.id, f ?? undefined));
    },
    [toCreate],
  );

  const newBlank = useCallback(
    (kind: "carousel" | "short") => {
      const now = new Date().toISOString();
      const seed: Seed = { title: kind === "carousel" ? "Untitled carousel" : "Untitled short video", quote: "", kind: "other", why: "" };
      const card: Card = {
        id: crypto.randomUUID(),
        seed,
        column: "scripted",
        format: kind === "carousel" ? "Carousel" : "Short-Form",
        createdAt: now,
        updatedAt: now,
        blank: true,
        lastFormat: kind,
        ...(kind === "carousel" ? { carousel: blankCarousel() } : { short: blankShort() }),
      };
      saveCards([...cardsRef.current, card]);
      setStudio({ kind, cardId: card.id });
    },
    [saveCards],
  );

  const discard = useCallback(
    (card: Card) => {
      if (!window.confirm(`Discard “${card.seed.title}”? Its meaning, hooks and anything made from it go too.`)) return;
      saveCards(cardsRef.current.filter((c) => c.id !== card.id));
    },
    [saveCards],
  );

  const findSeeds = useCallback((date: string, format?: MakeFormat) => toCreate((c) => c.openSeeds(date, format)), [toCreate]);

  const startNewDraft = useCallback(
    (seed: Seed, date: string, format: MakeFormat) => toCreate((c) => c.startNewDraft(seed, date, format)),
    [toCreate],
  );


  if (error && !settings) {
    return (
      <main className="p-8">
        <ErrorNote message={error} />
      </main>
    );
  }
  if (!today || !writeDate || !settings) return <main className="p-8 text-sm text-mute">Loading…</main>;

  const prevLoc = lastLocation(nav);
  const backLabel = prevLoc ? locationLabel(prevLoc, today) : null;
  const onHome = isHomeLocation(nav.current);
  const activeWriteDate = nav.current.tab === "write" && nav.current.writeDate ? nav.current.writeDate : writeDate;

  const home: HomeActions = {
    today,
    handle: settings.handle,
    cards,
    go: (page: HomePage) => navigate({ tab: "home", homePage: page }),
    goHome: handleGoHome,
    goBack: handleGoBack,
    backLabel,
    writePage: openWriting,
    findSeeds,
    openCard,
    startNewDraft,
    newBlank,
    discard,
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-4 py-3">
        <div>
          <h1 className="text-sm font-semibold tracking-tight">Life-First Content OS</h1>
          <p className="text-xs text-faint">Document life, not as content.</p>
        </div>
        <div className="flex items-center gap-1.5" aria-label="Page navigation">
          <button
            onClick={handleGoBack}
            disabled={!prevLoc}
            title={backLabel ? `Back to ${backLabel}` : "No previous page"}
            className="rounded-md border border-line px-2.5 py-1 text-xs text-mute transition-colors hover:border-ink/25 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Back
          </button>
          <button
            onClick={handleGoHome}
            disabled={onHome}
            title="Back to Home page"
            className="rounded-md border border-line px-2.5 py-1 text-xs text-mute transition-colors hover:border-ink/25 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            Home
          </button>
        </div>
        <nav className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                if (t.id === "write") {
                  setWriteDate(today);
                  navigate({ tab: "write", homePage: "home", writeDate: today });
                } else if (t.id === "home") {
                  navigate(HOME_LOCATION);
                } else {
                  navigate({ tab: t.id, homePage: "home" });
                }
              }}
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
          key={activeWriteDate}
          date={activeWriteDate}
          isToday={activeWriteDate === today}
          initialText={pages[activeWriteDate] ?? ""}
          onTracker={onTracker}
          onText={(text) => setPages((p) => ({ ...p, [activeWriteDate]: text }))}
          onBack={handleGoBack}
          backLabel={backLabel}
          onHome={handleGoHome}
          onFindSeeds={() => {
            createRef.current?.openSeeds(activeWriteDate);
            navigate({ tab: "create", homePage: "home" });
          }}
        />
      )}

      {tab === "home" && (homePage === "home" ? <Home a={home} /> : <StudioPage key={homePage} page={homePage} a={home} />)}

      {/* Create stays mounted so seeds, hooks and scripts survive tab switches. */}
      <div className={tab === "create" ? "flex min-h-0 flex-1" : "hidden"}>
        <CreateView
          today={today}
          cards={cards}
          addCard={addCard}
          patchCard={patchCard}
          mergeCard={mergeCard}
          whenSaved={whenSaved}
          openStudio={(kind, cardId) => setStudio({ kind, cardId })}
          handleRef={createRef}
        />
      </div>

      {tab === "board" && (
        <Board
          today={today}
          cards={cards}
          saveCards={saveCards}
          openStudio={(kind, cardId) => setStudio({ kind, cardId })}
          openInCreate={(card) => {
            createRef.current?.resume(card.id);
            navigate({ tab: "create", homePage: "home" });
          }}
        />
      )}

      {tab === "settings" && (
        <SettingsView settings={settings} update={updateSettings} canva={canva} onRefreshCanva={refreshCanva} />
      )}

      {studio && (
        <StudioHost
          studio={studio}
          cards={cards}
          handle={settings.handle}
          backLabel={locationLabel(nav.current, today)}
          canvaConnected={Boolean(canva?.connected)}
          onContinueCanva={continueInCanva}
          onOpenSettings={closeStudioToSettings}
          onChange={updateCard}
          onClose={closeStudio}
          onHome={closeStudioToHome}
        />
      )}
    </div>
  );
}

function StudioHost(props: {
  studio: { kind: "carousel" | "short"; cardId: string };
  cards: Card[];
  handle: string;
  backLabel: string;
  canvaConnected: boolean;
  onContinueCanva: (cardId: string, kind: "carousel" | "short", forceNew?: boolean) => Promise<void>;
  onOpenSettings: () => void;
  onChange: (id: string, patch: Partial<Card>) => void;
  onClose: () => void;
  onHome: () => void;
}) {
  const card = props.cards.find((c) => c.id === props.studio.cardId);
  if (props.studio.kind === "carousel" && card?.carousel) {
    return (
      <CarouselStudio
        key={card.id}
        title={cardTitle(card)}
        doc={card.carousel}
        handle={props.handle}
        series={card.series}
        backLabel={props.backLabel}
        canvaLink={card.canva?.carousel}
        canvaConnected={props.canvaConnected}
        onContinueCanva={(forceNew) => props.onContinueCanva(card.id, "carousel", forceNew)}
        onOpenSettings={props.onOpenSettings}
        onChange={(carousel) => props.onChange(card.id, { carousel })}
        onClose={props.onClose}
        onHome={props.onHome}
      />
    );
  }
  if (props.studio.kind === "short" && card?.short) {
    return (
      <ShortStudio
        key={card.id}
        title={cardTitle(card)}
        doc={card.short}
        handle={props.handle}
        series={card.series}
        backLabel={props.backLabel}
        canvaLink={card.canva?.short}
        canvaConnected={props.canvaConnected}
        onContinueCanva={(forceNew) => props.onContinueCanva(card.id, "short", forceNew)}
        onOpenSettings={props.onOpenSettings}
        onChange={(short) => props.onChange(card.id, { short })}
        onClose={props.onClose}
        onHome={props.onHome}
      />
    );
  }
  return null;
}
