"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { WORD_TARGET } from "@/lib/logic";
import { BGS } from "@/lib/palette";
import { cardTitle, editedAgo, editedAt, hasFormat, mainFormat, normalizeSlide } from "@/lib/progress";
import type { Card, MakeFormat, Seed } from "@/lib/types";
import { Scaled } from "../studio/shared";
import { SLIDE_H, SLIDE_W, SlideView } from "../studio/SlideView";

export function prettyDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export interface JournalEntry {
  date: string;
  words: number;
  done: boolean;
  seeds: number;
  seedList: Seed[];
  preview: string;
  updatedAt: string | null;
}

/** Every saved page, fetched when the view opens. */
export function useJournalEntries(): { entries: JournalEntry[] | null; error: string | null } {
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api<{ entries: JournalEntry[] }>("/api/journal/list")
      .then((r) => live && setEntries(r.entries))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, []);
  return { entries, error };
}

export type Kind = "journal" | MakeFormat;

export const KIND: Record<Kind | "draft", { label: string; dot: string }> = {
  journal: { label: "Journal", dot: "bg-sage" },
  broll: { label: "B-roll", dot: "bg-terracotta" },
  reel: { label: "Reel script", dot: "bg-terracotta" },
  carousel: { label: "Carousel", dot: "bg-purple" },
  short: { label: "Short video", dot: "bg-purple" },
  draft: { label: "Draft", dot: "bg-faint" },
};

/** Line icons for the Home shortcuts (drawn for this app). */
export function KindIcon({ name }: { name: Kind | "seeds" | "new" | "all" }) {
  const p = {
    new: <path d="M12 5v14M5 12h14" />,
    journal: (
      <>
        <path d="M6 4h9l3 3v13H6z" />
        <path d="M9 10h6M9 14h6M9 18h3" />
      </>
    ),
    seeds: (
      <>
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
        <path d="M12 8.5l1.2 2.3 2.3 1.2-2.3 1.2L12 15.5l-1.2-2.3L8.5 12l2.3-1.2z" />
      </>
    ),
    carousel: (
      <>
        <rect x="7" y="5" width="11" height="14" rx="2" />
        <path d="M4 7v10M21 7v10" />
      </>
    ),
    short: (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2" />
        <path d="M11 9.5v5l4-2.5z" />
      </>
    ),
    reel: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M6 11a6 6 0 0012 0M12 17v4" />
      </>
    ),
    broll: (
      <>
        <rect x="3" y="6" width="13" height="12" rx="2" />
        <path d="M16 10l5-3v10l-5-3" />
      </>
    ),
    all: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    ),
  }[name];
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {p}
    </svg>
  );
}

/** One item in a row or grid: thumbnail, title and a meta line. */
export function Tile(props: {
  thumb: ReactNode;
  title: string;
  kind: Kind | "draft";
  meta?: string;
  highlight?: boolean;
  onOpen: () => void;
  onDiscard?: () => void;
  extra?: ReactNode;
}) {
  const k = KIND[props.kind];
  return (
    <div className="group relative w-48 shrink-0">
      <button
        onClick={props.onOpen}
        className={`flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border bg-surface transition-colors ${
          props.highlight ? "border-purple/60" : "border-line group-hover:border-ink/30"
        }`}
      >
        {props.thumb}
      </button>
      {props.onDiscard && (
        <button
          onClick={props.onDiscard}
          title="Discard draft"
          className="absolute right-2 top-2 hidden h-6 w-6 rounded-full bg-canvas/90 text-xs text-mute hover:text-terracotta group-hover:block"
        >
          ×
        </button>
      )}
      <p className="mt-2 truncate text-sm font-medium" title={props.title}>
        {props.title}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-faint">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${k.dot}`} />
        {k.label}
        {props.meta && <> · {props.meta}</>}
      </p>
      {props.extra}
    </div>
  );
}

export function JournalThumb({ preview, words, empty }: { preview: string; words: number; empty?: boolean }) {
  if (empty) {
    return (
      <div className="flex h-36 w-28 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line text-mute">
        <KindIcon name="new" />
        <span className="text-[11px]">Start writing</span>
      </div>
    );
  }
  return (
    <div className="flex h-36 w-28 flex-col rounded-md bg-canvas p-2.5 text-left shadow-sm">
      <p className="line-clamp-[9] flex-1 text-[7.5px] leading-[1.45] text-mute">{preview}</p>
      <div className="mt-1.5 h-[3px] w-full rounded-full bg-line">
        <div className="h-full rounded-full bg-sage" style={{ width: `${Math.min(1, words / WORD_TARGET) * 100}%` }} />
      </div>
    </div>
  );
}

function TextThumb({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex h-32 w-36 flex-col rounded-md bg-canvas p-2.5 text-left">
      <p className="text-[8px] uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1.5 line-clamp-5 text-[11px] font-semibold leading-snug">{text}</p>
    </div>
  );
}

export function CardThumb({ card, as, handle }: { card: Card; as?: MakeFormat | null; handle: string }) {
  const f = as === undefined ? mainFormat(card) : as;
  if (f === "carousel" && card.carousel?.slides.length) {
    return (
      <Scaled naturalWidth={SLIDE_W} naturalHeight={SLIDE_H} width={120} className="rounded-sm shadow-sm">
        <SlideView slide={normalizeSlide(card.carousel.slides[0])} index={0} total={card.carousel.slides.length} handle={handle} />
      </Scaled>
    );
  }
  if (f === "short" && card.short) {
    const s = card.short;
    const theme = BGS[s.bg];
    return (
      <div
        className="relative flex h-36 w-[81px] items-center justify-center overflow-hidden rounded-sm p-1.5 text-center shadow-sm"
        style={{ background: theme.fill, color: s.media ? "#F4F4F0" : theme.text }}
      >
        {s.media?.type === "image" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.media.url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        )}
        {s.media?.type === "video" && <video src={s.media.url} muted preload="metadata" className="absolute inset-0 h-full w-full object-cover opacity-60" />}
        <span className="relative text-[9px] font-semibold leading-tight">{s.lines[0]}</span>
      </div>
    );
  }
  if (f === "reel" && card.reel) return <TextThumb label="Reel script" text={card.reel.spokenHook} />;
  if (f === "broll" && card.script) return <TextThumb label="B-roll" text={card.script.onScreenText} />;
  return <TextThumb label={card.hook ? "Hook chosen" : card.meaning ? "Meaning found" : "Seed"} text={card.hook?.text ?? card.seed.title} />;
}

/** A card as a tile: shown as its main format, opened where you'd continue it. */
export function CardTile(props: {
  card: Card;
  as?: MakeFormat;
  handle: string;
  onOpen: () => void;
  onDiscard?: () => void;
}) {
  const { card } = props;
  const f = props.as ?? mainFormat(card);
  const kind = f ?? card.lastFormat ?? "draft";
  const prefix =
    card.column === "posted"
      ? "posted · "
      : kind !== "draft" && !hasFormat(card, kind)
        ? "draft · "
        : "";
  return (
    <Tile
      thumb={<CardThumb card={card} as={f} handle={props.handle} />}
      title={cardTitle(card)}
      kind={kind}
      meta={`${prefix}Edited ${editedAgo(editedAt(card))}`}
      onOpen={props.onOpen}
      onDiscard={card.draft ? props.onDiscard : undefined}
    />
  );
}
