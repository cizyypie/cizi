"use client";

import { useState } from "react";
import { DEFAULT_STYLE_CARDS, SERIES } from "@/lib/series";
import type { SeriesId, Settings, StyleCard } from "@/lib/types";
import { Button, Panel } from "./ui";

const FIELDS: { key: keyof StyleCard; label: string }[] = [
  { key: "hookShape", label: "Hook shape" },
  { key: "storyBeats", label: "Story beats" },
  { key: "ending", label: "Ending" },
  { key: "pacing", label: "Pacing" },
  { key: "honesty", label: "Honesty moves" },
  { key: "visual", label: "Visual" },
  { key: "exampleHooks", label: "Hook patterns (no real quotes)" },
];

export default function SettingsView(props: { settings: Settings; update: (patch: Partial<Settings>) => void }) {
  const { settings, update } = props;
  const [voice, setVoice] = useState(settings.myVoice);
  const [open, setOpen] = useState<SeriesId | null>(null);
  const [draft, setDraft] = useState<StyleCard | null>(null);

  return (
    <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-2">
      <Panel
        title="My Voice"
        action={
          <Button variant="primary" disabled={voice === settings.myVoice} onClick={() => update({ myVoice: voice })}>
            Save
          </Button>
        }
      >
        <p className="mb-3 text-sm text-mute">
          Paste 5–10 things you really wrote: captions, notes, messages you&apos;re fine sharing. Every script copies this
          voice. It&apos;s sent to Gemini with each request.
        </p>
        <textarea
          value={voice}
          onChange={(e) => setVoice(e.target.value)}
          rows={14}
          placeholder={"jujur hari ini gue cuma pengen tidur tapi deadline mepet 😭\n\nbaru sadar ternyata..."}
          className="w-full resize-y rounded-lg border border-line p-3 text-sm leading-6 placeholder:text-faint focus:outline-none"
        />
      </Panel>

      <div className="flex flex-col gap-4">
        <Panel title="Your handle">
          <p className="mb-3 text-sm text-mute">Shown on your slides and in the Instagram-style previews. Nothing is posted anywhere.</p>
          <div className="flex items-center gap-1 rounded-md border border-line px-2 py-1.5 text-sm">
            <span className="text-faint">@</span>
            <input
              defaultValue={settings.handle}
              onBlur={(e) => {
                const handle = e.target.value.replace(/^@/, "").trim();
                if (handle && handle !== settings.handle) update({ handle });
              }}
              className="w-full focus:outline-none"
            />
          </div>
        </Panel>

        <Panel title="Series start dates">
          <p className="mb-3 text-sm text-mute">
            Day X counts from here. Leave empty and it starts the first time you script that series.
          </p>
          {SERIES.filter((s) => s.label === "Day X").map((s) => (
            <label key={s.id} className="mb-2 flex items-center justify-between gap-3 text-sm">
              <span>{s.name}</span>
              <input
                type="date"
                value={settings.seriesStart[s.id] ?? ""}
                onChange={(e) => update({ seriesStart: { [s.id]: e.target.value } })}
                className="rounded-md border border-line px-2 py-1 text-sm [color-scheme:dark]"
              />
            </label>
          ))}
        </Panel>

        <Panel title="Style cards">
          <p className="mb-3 text-sm text-mute">Structure and rhythm only. Your tone and pronoun toggles decide the language.</p>
          <ul className="space-y-2">
            {SERIES.map((s) => (
              <li key={s.id} className="rounded-lg border border-line">
                <button
                  onClick={() => {
                    setOpen(open === s.id ? null : s.id);
                    setDraft(settings.styleCards[s.id]);
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm"
                >
                  <span>{s.name}</span>
                  <span className="text-xs text-faint">{s.inspiredBy}</span>
                </button>
                {open === s.id && draft && (
                  <div className="space-y-3 border-t border-line p-3">
                    {FIELDS.map((f) => (
                      <label key={f.key} className="block">
                        <span className="text-xs text-faint">{f.label}</span>
                        <textarea
                          value={draft[f.key]}
                          onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                          rows={3}
                          className="mt-1 w-full resize-y rounded-md border border-line p-2 text-sm leading-5 focus:outline-none"
                        />
                      </label>
                    ))}
                    <div className="flex justify-between">
                      <Button onClick={() => setDraft(DEFAULT_STYLE_CARDS[s.id])}>Reset to default</Button>
                      <Button variant="primary" onClick={() => update({ styleCards: { [s.id]: draft } as Settings["styleCards"] })}>
                        Save card
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
