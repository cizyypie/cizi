"use client";

import type { ReactNode } from "react";
import { hasFormat, isFresh } from "@/lib/progress";
import { seriesName } from "@/lib/series";
import type { Card, Hook, MakeFormat } from "@/lib/types";
import { Button, Chip, CopyButton, ErrorNote, Panel, Segmented, Spinner } from "./ui";

const FORMATS: { value: MakeFormat; label: string }[] = [
  { value: "broll", label: "B-roll" },
  { value: "reel", label: "Reel script" },
  { value: "carousel", label: "Carousel" },
  { value: "short", label: "Short video" },
];

const HINT: Record<MakeFormat, string> = {
  broll: "Low energy, zero-face: a 3-clip shot list, on-screen text and a voiceover.",
  reel: "High energy, talking-head: a timed script and a filming plan.",
  carousel: "Medium energy: 5–7 slides you can edit, preview and download.",
  short: "A really short silent text or quote video (4–12 s).",
};

const LOADING: Record<MakeFormat, string> = {
  broll: "Writing it honestly…",
  reel: "Writing the script and plan…",
  carousel: "Making the slides…",
  short: "Writing the lines…",
};

export default function MakePanel(props: {
  hook: Hook | null;
  format: MakeFormat;
  onFormat: (f: MakeFormat) => void;
  /** The card being worked on; its saved version of `format` is shown. */
  card: Card | null;
  state: { loading: boolean; error?: string };
  /** Something else is being written right now. */
  busyElsewhere?: boolean;
  onRegenerate: () => void;
  onExpand: () => void;
  openStudio: (kind: "carousel" | "short", cardId: string) => void;
}) {
  const { hook, format, state } = props;
  const card = props.card && hasFormat(props.card, format) ? props.card : null;
  const madeFor = card?.madeFor?.[format] ?? card?.hook?.text;
  const stale = Boolean(card && hook && !isFresh(card, format, hook.text));
  return (
    <Panel
      step="3"
      title="Make it"
      action={
        hook && (
          <Button onClick={props.onRegenerate} disabled={state.loading || props.busyElsewhere}>
            {card ? "Regenerate" : "Write it"}
          </Button>
        )
      }
    >
      <div className="mb-4">
        <Segmented label="Format" value={format} onChange={props.onFormat} options={FORMATS} />
        <p className="mt-2 text-xs text-faint">{HINT[format]}</p>
      </div>
      {!hook && <p className="text-sm text-mute">Pick a hook first.</p>}
      {hook && !card && !state.loading && !state.error && (
        <p className="text-sm text-mute">{props.busyElsewhere ? "Waiting for the other one to finish…" : "Not written yet."}</p>
      )}
      {state.loading && <Spinner label={LOADING[format]} />}
      {state.error && <ErrorNote message={state.error} />}
      {card && !state.loading && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {card.series && <Chip>{seriesName(card.series)}</Chip>}
            {card.label && <Chip>{card.label}</Chip>}
            <span className="text-xs text-sage">Saved{card.draft ? "" : " to board"}</span>
          </div>
          {stale && (
            <p className="rounded-md border border-line px-3 py-2 text-xs text-mute">
              Written for an earlier hook{madeFor ? <>: “{madeFor}”</> : null}. Press Regenerate to write it for the new one.
            </p>
          )}
          {format === "broll" && <Broll card={card} />}
          {format === "reel" && <Reel card={card} onExpand={props.onExpand} />}
          {format === "carousel" && card.carousel && (
            <>
              <ol className="space-y-2">
                {card.carousel.slides.map((s, i) => (
                  <li key={s.id} className="flex gap-3 text-sm">
                    <span className="font-mono text-faint">{i + 1}</span>
                    <span>
                      <span className="font-medium">{s.title}</span>
                      {s.body && <span className="mt-0.5 block text-xs text-mute">{s.body}</span>}
                    </span>
                  </li>
                ))}
              </ol>
              <Button variant="primary" onClick={() => props.openStudio("carousel", card.id)}>
                Open Carousel Studio →
              </Button>
            </>
          )}
          {format === "short" && card.short && (
            <>
              <div className="rounded-lg bg-canvas px-4 py-5 text-center">
                {card.short.lines.map((l, i) => (
                  <p key={i} className="text-lg font-semibold leading-snug">
                    {l}
                  </p>
                ))}
              </div>
              <p className="text-xs text-faint">
                {card.short.style === "quote" ? "One quote" : "Text beats"} · {card.short.durationSec}s
              </p>
              <Button variant="primary" onClick={() => props.openStudio("short", card.id)}>
                Open Short Video Studio →
              </Button>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}

function Block(props: { title: string; copy: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-faint">{props.title}</p>
        <CopyButton text={props.copy} />
      </div>
      {props.children}
    </div>
  );
}

function Broll({ card }: { card: Card }) {
  const s = card.script;
  if (!s) return null;
  return (
    <>
      <Block title="On-screen text (first 2 seconds)" copy={s.onScreenText}>
        <p className="rounded-lg bg-canvas px-4 py-5 text-center text-lg font-semibold leading-snug">{s.onScreenText}</p>
      </Block>
      <Block title="Shot list" copy={s.shots.map((x, i) => `${i + 1}. ${x.clip}${x.onScreen ? ` [text: ${x.onScreen}]` : ""}`).join("\n")}>
        <ol className="space-y-2">
          {s.shots.map((x, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="font-mono text-faint">{i + 1}</span>
              <span>
                {x.clip}
                {x.onScreen && <span className="mt-0.5 block text-xs text-purple">text: {x.onScreen}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Block>
      <Block title="Voiceover / caption" copy={s.voiceover}>
        <p className="whitespace-pre-line text-sm leading-6">{s.voiceover}</p>
      </Block>
      <Block title="The honest story" copy={s.story}>
        <p className="whitespace-pre-line text-sm leading-6 text-mute">{s.story}</p>
      </Block>
      <Block title="Closing question" copy={s.closingQuestion}>
        <p className="text-sm">{s.closingQuestion}</p>
      </Block>
    </>
  );
}

function Reel({ card, onExpand }: { card: Card; onExpand: () => void }) {
  const r = card.reel;
  if (!r) return null;
  const scriptText = r.beats.map((b) => `[${b.time}] ${b.say}${b.onScreen ? `  (text: ${b.onScreen})` : ""}\n  → ${b.action}`).join("\n");
  const planText = [
    `Setting: ${r.plan.setting}`,
    `Camera: ${r.plan.camera}`,
    `Light: ${r.plan.light}`,
    `Props: ${r.plan.props.join(", ")}`,
    `B-roll: ${r.plan.bRoll.join("; ")}`,
    `Tips: ${r.plan.tips.join("; ")}`,
  ].join("\n");
  const lf = r.longForm;
  return (
    <>
      <Block title={`Hook · ~${r.durationSec}s Reel`} copy={`${r.spokenHook}\n\n${r.onScreenHook}`}>
        <p className="text-[15px] font-semibold leading-snug">“{r.spokenHook}”</p>
        <p className="mt-2 rounded-md bg-canvas px-3 py-2 text-sm">on screen: {r.onScreenHook}</p>
      </Block>
      <Block title="Script, beat by beat" copy={scriptText}>
        <ol className="space-y-3">
          {r.beats.map((b, i) => (
            <li key={i} className="grid grid-cols-[52px_1fr] gap-2 text-sm">
              <span className="font-mono text-xs text-faint">{b.time}</span>
              <span>
                {b.say}
                <span className="mt-0.5 block text-xs text-mute">→ {b.action}</span>
                {b.onScreen && <span className="mt-0.5 block text-xs text-purple">text: {b.onScreen}</span>}
              </span>
            </li>
          ))}
        </ol>
      </Block>
      <Block title="Filming plan" copy={planText}>
        <dl className="grid grid-cols-[70px_1fr] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-faint">Setting</dt>
          <dd>{r.plan.setting}</dd>
          <dt className="text-faint">Camera</dt>
          <dd>{r.plan.camera}</dd>
          <dt className="text-faint">Light</dt>
          <dd>{r.plan.light}</dd>
          <dt className="text-faint">Props</dt>
          <dd>{r.plan.props.join(", ")}</dd>
          <dt className="text-faint">B-roll</dt>
          <dd>{r.plan.bRoll.join(" · ")}</dd>
          <dt className="text-faint">Tips</dt>
          <dd>
            <ul className="list-disc pl-4">
              {r.plan.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </dd>
        </dl>
      </Block>
      <Block title="Caption" copy={`${r.caption}\n\n${r.closingQuestion}`}>
        <p className="whitespace-pre-line text-sm leading-6">{r.caption}</p>
        <p className="mt-2 text-sm">{r.closingQuestion}</p>
      </Block>

      {lf ? (
        <Block
          title={`Long-form · ~${lf.minutes} min`}
          copy={[
            lf.title,
            "",
            `Intro: ${lf.intro}`,
            ...lf.sections.map((s) => `\n${s.heading} (~${s.minutes} min)\n${s.points.map((p) => `- ${p}`).join("\n")}${s.bRoll ? `\nB-roll: ${s.bRoll}` : ""}`),
            "",
            `Outro: ${lf.outro}`,
            lf.closingQuestion,
          ].join("\n")}
        >
          <p className="text-[15px] font-semibold">{lf.title}</p>
          <p className="mt-2 text-sm text-mute">{lf.intro}</p>
          <ol className="mt-3 space-y-3">
            {lf.sections.map((s, i) => (
              <li key={i} className="text-sm">
                <p className="font-medium">
                  {i + 1}. {s.heading} <span className="font-mono text-xs text-faint">~{s.minutes}m</span>
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-mute">
                  {s.points.map((p, k) => (
                    <li key={k}>{p}</li>
                  ))}
                </ul>
                {s.bRoll && <p className="mt-1 text-xs text-purple">B-roll: {s.bRoll}</p>}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-mute">{lf.outro}</p>
          <p className="mt-2 text-sm">{lf.closingQuestion}</p>
        </Block>
      ) : (
        <Button onClick={onExpand}>Expand to Long-Form (3–5 min) →</Button>
      )}
    </>
  );
}
