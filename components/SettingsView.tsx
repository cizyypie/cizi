"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { CanvaStatus } from "@/lib/canva";
import { DEFAULT_STYLE_CARDS, SERIES } from "@/lib/series";
import type { SeriesId, Settings, StyleCard } from "@/lib/types";
import { Button, ErrorNote, Panel } from "./ui";

const FIELDS: { key: keyof StyleCard; label: string }[] = [
  { key: "hookShape", label: "Hook shape" },
  { key: "storyBeats", label: "Story beats" },
  { key: "ending", label: "Ending" },
  { key: "pacing", label: "Pacing" },
  { key: "honesty", label: "Honesty moves" },
  { key: "visual", label: "Visual" },
  { key: "exampleHooks", label: "Hook patterns (no real quotes)" },
];

export default function SettingsView(props: {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  canva: CanvaStatus | null;
  onRefreshCanva: () => void;
}) {
  const { settings, update, canva, onRefreshCanva } = props;
  const [voice, setVoice] = useState(settings.myVoice);
  const [open, setOpen] = useState<SeriesId | null>(null);
  const [draft, setDraft] = useState<StyleCard | null>(null);
  const [canvaBusy, setCanvaBusy] = useState(false);
  const [canvaError, setCanvaError] = useState<string | null>(null);

  async function disconnectCanva() {
    setCanvaBusy(true);
    setCanvaError(null);
    try {
      await api("/api/canva/disconnect", { method: "POST" });
      onRefreshCanva();
    } catch (e) {
      setCanvaError((e as Error).message);
    } finally {
      setCanvaBusy(false);
    }
  }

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
        <Panel
          title="Canva"
          action={
            canva?.connected ? (
              <span className="rounded bg-sage/15 px-2 py-0.5 text-xs text-sage">Connected</span>
            ) : canva?.configured ? (
              <span className="text-xs text-faint">Not connected</span>
            ) : (
              <span className="text-xs text-faint">Setup required</span>
            )
          }
        >
          <p className="mb-3 text-sm text-mute">
            Connect your Canva account to send Carousel or Short Video drafts straight into Canva as editable designs.
          </p>
          {canvaError && (
            <div className="mb-3">
              <ErrorNote message={canvaError} />
            </div>
          )}
          {!canva && <p className="text-xs text-faint">Checking Canva status…</p>}
          {canva && !canva.configured && (
            <div className="space-y-2 rounded-lg border border-line p-3 text-xs text-mute">
              <p className="font-medium text-ink">One-time setup:</p>
              <ol className="list-decimal space-y-1 pl-4">
                <li>
                  Create a Connect API integration in the{" "}
                  <a
                    href="https://www.canva.dev/portal/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink underline hover:opacity-80"
                  >
                    Canva Developer Portal
                  </a>{" "}
                  and enable scopes <code className="text-ink">design:content:write</code>,{" "}
                  <code className="text-ink">design:content:read</code>, and{" "}
                  <code className="text-ink">design:meta:read</code>.
                </li>
                <li>
                  Add this Redirect URI: <code className="text-ink">{canva.redirectUri}</code>
                </li>
                <li>
                  Put <code className="text-ink">CANVA_CLIENT_ID</code> and <code className="text-ink">CANVA_CLIENT_SECRET</code> in <code className="text-ink">.env.local</code>, restart <code className="text-ink">npm run dev</code>, and open the app at <code className="text-ink">http://127.0.0.1:3000</code>.
                </li>
              </ol>
            </div>
          )}
          {canva && canva.configured && !canva.connected && (
            <a
              href="/api/canva/connect"
              className="inline-block rounded-md bg-ink px-3 py-1.5 text-sm text-canvas transition-colors hover:bg-ink/90"
            >
              Connect Canva →
            </a>
          )}
          {canva && canva.connected && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-faint">Use &ldquo;Continue in Canva&rdquo; inside Carousel Studio or Short Video Studio.</p>
              <Button onClick={disconnectCanva} disabled={canvaBusy}>
                {canvaBusy ? "Disconnecting…" : "Disconnect"}
              </Button>
            </div>
          )}
        </Panel>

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
