"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { WORD_TARGET, countWords, type TrackerDay } from "@/lib/logic";

const TIMER_MS = 10 * 60 * 1000;

/**
 * Full-screen morning pages. Only the text and a thin progress bar stay visible;
 * the controls fade out while typing and come back on mouse move.
 */
export default function SilenceMode(props: {
  date: string;
  /** False when continuing an earlier day's page. */
  isToday: boolean;
  initialText: string;
  onTracker: (t: TrackerDay[]) => void;
  /** Keeps the parent's copy current, so leaving and coming back never shows stale text. */
  onText: (text: string) => void;
  onBack: () => void;
  backLabel: string | null;
  onHome: () => void;
  onFindSeeds: () => void;
}) {
  const { date, onTracker } = props;
  const [text, setText] = useState(props.initialText);
  const [saved, setSaved] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [timerEnd, setTimerEnd] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [timerDone, setTimerDone] = useState(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(text);

  const words = countWords(text);
  const progress = Math.min(words / WORD_TARGET, 1);

  const save = useCallback(async () => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    const res = await api<{ tracker: TrackerDay[] }>("/api/journal", {
      method: "PUT",
      body: { date, text: latest.current },
    });
    setSaved(true);
    onTracker(res.tracker);
  }, [date, onTracker]);

  function onChange(value: string) {
    setText(value);
    props.onText(value);
    latest.current = value;
    setSaved(false);
    setControlsVisible(false);
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(save, 800);
  }

  function revealControls() {
    setControlsVisible(true);
    if (hideTimeout.current) clearTimeout(hideTimeout.current);
    hideTimeout.current = setTimeout(() => setControlsVisible(false), 2500);
  }

  // Timer tick (silent). When it ends, mark the day and show the edge glow.
  useEffect(() => {
    if (timerEnd === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= timerEnd) {
        clearInterval(id);
        setTimerEnd(null);
        setTimerDone(true);
        api<{ tracker: TrackerDay[] }>("/api/journal", { method: "PUT", body: { date, timerDone: true } })
          .then((r) => onTracker(r.tracker))
          .catch(() => {});
      }
    }, 1000);
    return () => clearInterval(id);
  }, [timerEnd, date, onTracker]);

  // Save on the way out.
  useEffect(
    () => () => {
      if (saveTimeout.current) {
        clearTimeout(saveTimeout.current);
        void fetch("/api/journal", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, text: latest.current }),
          keepalive: true,
        });
      }
    },
    [date],
  );

  const timerLeft = timerEnd ? Math.max(timerEnd - now, 0) : 0;
  const timerProgress = timerEnd ? 1 - timerLeft / TIMER_MS : timerDone ? 1 : 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-canvas ${timerDone ? "timer-done" : ""}`}
      onMouseMove={revealControls}
    >
      {/* Word progress: the only thing always visible besides the text. */}
      <div className="h-[2px] w-full bg-line">
        <div
          className={`h-full transition-all duration-500 ${progress >= 1 ? "bg-sage" : "bg-ink/40"}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div
        className={`flex items-center justify-between px-6 py-3 text-xs text-mute transition-opacity duration-700 ${
          controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <div className="flex items-center gap-3">
          {props.backLabel && (
            <button onClick={props.onBack} className="hover:text-ink" title={`Back to ${props.backLabel}`}>
              ← Back ({props.backLabel})
            </button>
          )}
          <button onClick={props.onHome} className="hover:text-ink" title="Back to Home page">
            {props.backLabel ? "Home" : "← Home"}
          </button>
        </div>
        {!props.isToday && (
          <span className="text-ink">
            {new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}&apos;s page
          </span>
        )}
        <div className="flex items-center gap-4">
          <span className="font-mono">
            {words} / {WORD_TARGET} words {saved ? "· saved" : ""}
          </span>
          {timerEnd ? (
            <button onClick={() => setTimerEnd(null)} className="font-mono hover:text-ink" title="Stop timer">
              {Math.ceil(timerLeft / 60000)} min left
            </button>
          ) : timerDone ? (
            <span className="text-sage">10 minutes done</span>
          ) : (
            <button
              onClick={() => {
                setNow(Date.now());
                setTimerEnd(Date.now() + TIMER_MS);
              }}
              className="hover:text-ink"
            >
              Start 10-min silent timer
            </button>
          )}
          <button
            onClick={async () => {
              await save();
              props.onFindSeeds();
            }}
            disabled={!text.trim()}
            className="rounded-md border border-line px-3 py-1.5 text-ink hover:border-ink/30 disabled:opacity-40"
          >
            Find Content Seeds →
          </button>
        </div>
      </div>

      <textarea
        autoFocus
        value={text}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        placeholder={"Write everything in your head. Two pages. Nothing in your ears.\n\nStart a paragraph with // to keep it private: it never goes to the AI."}
        className="mx-auto w-full max-w-2xl flex-1 resize-none px-6 pb-24 pt-8 text-lg leading-8 text-ink placeholder:text-faint focus:outline-none focus-visible:outline-none"
      />

      {(timerEnd || timerDone) && (
        <div className="h-[2px] w-full bg-line">
          <div
            className={`h-full transition-all duration-1000 ${timerDone ? "bg-sage" : "bg-ink/20"}`}
            style={{ width: `${timerProgress * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
