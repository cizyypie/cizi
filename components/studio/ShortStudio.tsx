"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { INKS } from "@/lib/palette";
import type { CanvaLink, PlacedSticker, SeriesId, ShortVideoDoc } from "@/lib/types";
import { Button, ErrorNote, Segmented } from "../ui";
import { IgReelPreview } from "./IgPreview";
import { BgSwatches, downloadBlob, Field, slug, StickerLibrary, TypographyControls, uploadFile } from "./shared";
import { drawFrame, hitSticker, loadStickers, pickRecorderType, resolveShortFonts, V_H, V_W, type ShortAssets } from "./shortRender";

function loadMedia(media: ShortVideoDoc["media"]): Promise<HTMLImageElement | HTMLVideoElement | undefined> {
  if (!media) return Promise.resolve(undefined);
  if (media.type === "image") {
    const img = new Image();
    img.src = media.url;
    return img.decode().then(() => img, () => undefined);
  }
  const v = document.createElement("video");
  v.src = media.url;
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  return new Promise((resolve) => {
    v.onloadeddata = () => resolve(v);
    v.onerror = () => resolve(undefined);
  });
}

export default function ShortStudio(props: {
  title: string;
  doc: ShortVideoDoc;
  handle: string;
  series?: SeriesId;
  onChange: (doc: ShortVideoDoc) => void;
  onClose: () => void;
  onHome: () => void;
  backLabel?: string;
  canvaLink?: CanvaLink;
  canvaConnected?: boolean;
  onContinueCanva: (forceNew?: boolean) => Promise<void>;
  onOpenSettings: () => void;
}) {
  const [doc, setDoc] = useState(props.doc);
  const [playing, setPlaying] = useState(true);
  const [showUi, setShowUi] = useState(true);
  const [selSticker, setSelSticker] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageH, setStageH] = useState(700);
  const assets = useRef<ShortAssets>({ stickers: new Map(), font: "Arial" });
  const docRef = useRef(doc);
  const clock = useRef({ start: 0, pausedAt: 0 });
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);
  useEffect(() => {
    clock.current.start = performance.now();
  }, []);

  const commit = useCallback(
    (next: ShortVideoDoc) => {
      setDoc(next);
      props.onChange(next);
    },
    [props],
  );

  // Load font, media and sticker images whenever they change.
  useEffect(() => {
    const resolved = resolveShortFonts({ contentFont: doc.contentFont, highlightFont: doc.highlightFont });
    assets.current.font = resolved.font;
    assets.current.highlightFont = resolved.highlightFont;
  }, [doc.contentFont, doc.highlightFont]);
  useEffect(() => {
    let alive = true;
    loadMedia(doc.media).then((m) => {
      if (!alive) return;
      const old = assets.current.media;
      if (old instanceof HTMLVideoElement) old.pause();
      assets.current.media = m;
      if (m instanceof HTMLVideoElement) void m.play();
    });
    return () => {
      alive = false;
    };
  }, [doc.media]);
  useEffect(() => {
    void loadStickers(doc.stickers, assets.current.stickers);
  }, [doc.stickers]);

  // Preview loop.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const ctx = canvasRef.current?.getContext("2d");
      const d = docRef.current;
      if (ctx) {
        const c = clock.current;
        const elapsed = playing ? (performance.now() - c.start) / 1000 : c.pausedAt;
        drawFrame(ctx, d, elapsed % d.durationSec, assets.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  function togglePlay() {
    const c = clock.current;
    if (playing) c.pausedAt = (performance.now() - c.start) / 1000;
    else c.start = performance.now() - c.pausedAt * 1000;
    setPlaying(!playing);
  }
  function restart() {
    clock.current = { start: performance.now(), pausedAt: 0 };
    const m = assets.current.media;
    if (m instanceof HTMLVideoElement) m.currentTime = 0;
  }

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStageH(e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shownW = Math.max(220, Math.min(420, ((stageH - 40) * 9) / 16));

  // Drag stickers on the canvas.
  function onCanvasDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const toFrame = (cx: number, cy: number) => ({ x: ((cx - rect.left) / rect.width) * V_W, y: ((cy - rect.top) / rect.height) * V_H });
    const p = toFrame(e.clientX, e.clientY);
    const hit = hitSticker(docRef.current, p.x, p.y);
    setSelSticker(hit?.id ?? null);
    if (!hit) return;
    e.preventDefault();
    const start = { px: p.x, py: p.y, x: hit.x, y: hit.y };
    const move = (ev: PointerEvent) => {
      const q = toFrame(ev.clientX, ev.clientY);
      const x = Math.min(100, Math.max(0, start.x + ((q.x - start.px) / V_W) * 100));
      const y = Math.min(100, Math.max(0, start.y + ((q.y - start.py) / V_H) * 100));
      const d = docRef.current;
      commit({ ...d, stickers: d.stickers.map((s) => (s.id === hit.id ? { ...s, x, y } : s)) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const sticker = doc.stickers.find((s) => s.id === selSticker) ?? null;
  function patchSticker(id: string, p: Partial<PlacedSticker>) {
    commit({ ...doc, stickers: doc.stickers.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  }
  function addSticker(ref: string) {
    const s: PlacedSticker = {
      id: Math.random().toString(36).slice(2, 9),
      ref,
      x: 50 + (Math.random() * 30 - 15),
      y: 22 + Math.random() * 10,
      size: ref.startsWith("text:") ? 300 : ref.startsWith("emoji:") ? 150 : 170,
      rotate: Math.round(Math.random() * 16 - 8),
      color: INKS[2 + Math.floor(Math.random() * 4)],
    };
    commit({ ...doc, stickers: [...doc.stickers, s] });
    setSelSticker(s.id);
  }

  async function onUpload(file: File) {
    setBusy("Uploading…");
    setError(null);
    try {
      commit({ ...doc, media: await uploadFile(file) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  // Export: draw the video in real time onto an off-screen canvas and record it. Plain video, no Instagram UI.
  async function exportVideo() {
    const type = pickRecorderType();
    if (!type) {
      setError("This browser can't record video.");
      return;
    }
    setError(null);
    setPlaying(false);
    const d = docRef.current;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = V_W;
      canvas.height = V_H;
      const ctx = canvas.getContext("2d")!;
      const media = await loadMedia(d.media);
      const exportAssets: ShortAssets = { ...assets.current, media };
      await loadStickers(d.stickers, exportAssets.stickers);
      if (media instanceof HTMLVideoElement) {
        media.currentTime = 0;
        await media.play();
      }
      drawFrame(ctx, d, 0, exportAssets);
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: type.mime, videoBitsPerSecond: 8_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      rec.start(250);
      const t0 = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const t = (performance.now() - t0) / 1000;
          drawFrame(ctx, d, Math.min(t, d.durationSec), exportAssets);
          setBusy(`Recording ${Math.min(d.durationSec, Math.ceil(t))}/${d.durationSec}s… keep this tab open`);
          if (t >= d.durationSec) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      rec.stop();
      await done;
      if (media instanceof HTMLVideoElement) media.pause();
      downloadBlob(new Blob(chunks, { type: type.mime.split(";")[0] }), `${slug(d.lines[0] ?? props.title)}-short.${type.ext}`);
    } catch (e) {
      setError(`Export failed: ${(e as Error).message}`);
    } finally {
      setBusy(null);
      restart();
      setPlaying(true);
    }
  }

  const canvas = (
    <canvas
      ref={canvasRef}
      width={V_W}
      height={V_H}
      onPointerDown={onCanvasDown}
      className="h-full w-full"
      style={{ touchAction: "none", cursor: "default" }}
    />
  );

  const maxLines = doc.style === "quote" ? 1 : 4;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-canvas">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-1.5">
          <Button
            onClick={props.onClose}
            title={props.backLabel ? `Back to ${props.backLabel}` : "Back to last page"}
            className="px-2.5 py-1 text-xs"
          >
            ← Back
          </Button>
          <Button onClick={props.onHome} title="Back to Home page" className="px-2.5 py-1 text-xs">
            Home
          </Button>
        </div>
        <div className="mr-2">
          <h2 className="text-sm font-semibold">Short Video Studio</h2>
          <p className="max-w-xs truncate text-xs text-faint">{props.title}</p>
        </div>
        <Button onClick={togglePlay}>{playing ? "Pause" : "Play"}</Button>
        <Button onClick={restart}>Restart</Button>
        <label className="flex items-center gap-2 text-xs text-mute">
          <input type="checkbox" checked={showUi} onChange={(e) => setShowUi(e.target.checked)} />
          Instagram preview
        </label>
        {busy && <span className="animate-pulse text-xs text-mute">{busy}</span>}
        <div className="ml-auto flex items-center gap-2">
          <Button onClick={exportVideo} disabled={!!busy}>
            Download video
          </Button>
          {props.canvaLink ? (
            <>
              <Button
                disabled={!!busy}
                onClick={async () => {
                  setError(null);
                  setBusy("Opening Canva…");
                  try {
                    await props.onContinueCanva(false);
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Open in Canva ↗
              </Button>
              <Button
                disabled={!!busy}
                title="Export latest frames as a new editable Canva design"
                onClick={async () => {
                  setError(null);
                  setBusy("Sending frames to Canva…");
                  try {
                    await props.onContinueCanva(true);
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Sync new copy
              </Button>
            </>
          ) : (
            <Button
              disabled={!!busy}
              title={props.canvaConnected ? "Export frames to Canva as an editable design" : "Connect Canva in Settings first"}
              onClick={async () => {
                if (!props.canvaConnected) {
                  props.onOpenSettings();
                  return;
                }
                setError(null);
                setBusy("Sending frames to Canva…");
                try {
                  await props.onContinueCanva(false);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(null);
                }
              }}
            >
              Continue in Canva ↗
            </Button>
          )}
          <Button variant="primary" onClick={props.onClose}>
            Done
          </Button>
        </div>
      </header>
      {error && (
        <div className="px-4 pt-3">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[1fr_360px]">
        <div ref={stageRef} className="flex min-h-0 items-center justify-center p-5">
          {showUi ? (
            <IgReelPreview handle={props.handle} width={shownW} caption={doc.caption}>
              {canvas}
            </IgReelPreview>
          ) : (
            <div className="overflow-hidden rounded-xl border border-line" style={{ width: shownW, height: (shownW * 16) / 9 }}>
              {canvas}
            </div>
          )}
        </div>

        <aside className="space-y-5 overflow-y-auto border-l border-line p-4">
          {sticker && (
            <section className="space-y-3 rounded-lg border border-purple/40 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Sticker</p>
                <button onClick={() => setSelSticker(null)} className="text-xs text-faint hover:text-ink">
                  close
                </button>
              </div>
              <Field label={`Size · ${sticker.size}px`}>
                <input type="range" min={60} max={800} value={sticker.size} onChange={(e) => patchSticker(sticker.id, { size: +e.target.value })} className="w-full" />
              </Field>
              <Field label={`Rotate · ${sticker.rotate}°`}>
                <input type="range" min={-45} max={45} value={sticker.rotate} onChange={(e) => patchSticker(sticker.id, { rotate: +e.target.value })} className="w-full" />
              </Field>
              {!sticker.ref.startsWith("emoji:") && (
                <div className="flex gap-1.5">
                  {INKS.map((c) => (
                    <button
                      key={c}
                      onClick={() => patchSticker(sticker.id, { color: c })}
                      className={`h-6 w-6 rounded-full border ${sticker.color === c ? "ring-2 ring-ink/50" : "border-line"}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}
              <Button
                onClick={() => {
                  commit({ ...doc, stickers: doc.stickers.filter((s) => s.id !== sticker.id) });
                  setSelSticker(null);
                }}
              >
                Delete sticker
              </Button>
            </section>
          )}

          <section className="space-y-3">
            <Segmented
              label="Style"
              value={doc.style}
              onChange={(style) => commit({ ...doc, style, lines: style === "quote" ? [doc.lines.join(" ")] : doc.lines })}
              options={[
                { value: "quote", label: "One quote" },
                { value: "beats", label: "Text beats" },
              ]}
            />
            {doc.lines.map((line, i) => (
              <Field key={i} label={doc.style === "quote" ? "Quote" : `Line ${i + 1}${i === 0 ? " (hook)" : ""}`}>
                <div className="flex gap-2">
                  <textarea
                    value={line}
                    onChange={(e) => commit({ ...doc, lines: doc.lines.map((l, k) => (k === i ? e.target.value : l)) })}
                    rows={2}
                    className="w-full resize-y rounded-md border border-line p-2 text-sm focus:outline-none"
                  />
                  {doc.lines.length > 1 && (
                    <button onClick={() => commit({ ...doc, lines: doc.lines.filter((_, k) => k !== i) })} className="text-faint hover:text-terracotta">
                      ✕
                    </button>
                  )}
                </div>
              </Field>
            ))}
            {doc.lines.length < maxLines && (
              <button onClick={() => commit({ ...doc, lines: [...doc.lines, ""] })} className="text-xs text-mute hover:text-ink">
                + Add line
              </button>
            )}
          </section>

          <section className="space-y-3">
            <Field label={`Length · ${doc.durationSec}s`}>
              <input type="range" min={4} max={12} value={doc.durationSec} onChange={(e) => commit({ ...doc, durationSec: +e.target.value })} className="w-full" />
            </Field>
            <Field label={`Text size · ${doc.textSize}`}>
              <input type="range" min={40} max={130} value={doc.textSize} onChange={(e) => commit({ ...doc, textSize: +e.target.value })} className="w-full" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Segmented
                label="Text position"
                value={doc.textPos}
                onChange={(textPos) => commit({ ...doc, textPos })}
                options={[
                  { value: "top", label: "Top" },
                  { value: "center", label: "Center" },
                  { value: "bottom", label: "Lower" },
                ]}
              />
              <Segmented
                label="Text align"
                value={doc.textAlign ?? "left"}
                onChange={(textAlign) => commit({ ...doc, textAlign })}
                options={[
                  { value: "left", label: "Left" },
                  { value: "center", label: "Center" },
                  { value: "right", label: "Right" },
                ]}
              />
            </div>
            <TypographyControls
              contentFont={doc.contentFont}
              highlightFont={doc.highlightFont}
              captionStyle={doc.captionStyle}
              captionBorder={doc.captionBorder}
              onContentFont={(contentFont) => commit({ ...doc, contentFont })}
              onHighlightFont={(highlightFont) => commit({ ...doc, highlightFont })}
              onCaptionStyle={(captionStyle) => commit({ ...doc, captionStyle })}
              onCaptionBorder={(captionBorder) => commit({ ...doc, captionBorder })}
            />
            <Field label="Background">
              <BgSwatches value={doc.bg} onChange={(bg) => commit({ ...doc, bg })} />
            </Field>
            <Field label="Your photo or clip">
              <input
                ref={fileRef}
                type="file"
                accept="image/*,video/mp4,video/webm,video/quicktime"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onUpload(f);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-3">
                <Button onClick={() => fileRef.current?.click()}>{doc.media ? "Replace" : "Upload"}</Button>
                {doc.media && (
                  <button onClick={() => commit({ ...doc, media: undefined })} className="text-xs text-faint hover:text-terracotta">
                    remove {doc.media.type}
                  </button>
                )}
              </div>
            </Field>
          </section>

          <section>
            <p className="mb-2 text-sm font-medium">Stickers</p>
            <StickerLibrary related={doc.related} series={props.series} onPick={addSticker} />
            <p className="mt-2 text-xs text-faint">Click to add · drag on the video</p>
          </section>

          <section className="space-y-3 border-t border-line pt-4">
            <Field label="Caption">
              <textarea
                value={doc.caption}
                onChange={(e) => commit({ ...doc, caption: e.target.value })}
                rows={3}
                className="w-full resize-y rounded-md border border-line p-2 text-sm focus:outline-none"
              />
            </Field>
            <Field label="Closing question">
              <textarea
                value={doc.closingQuestion}
                onChange={(e) => commit({ ...doc, closingQuestion: e.target.value })}
                rows={2}
                className="w-full resize-y rounded-md border border-line p-2 text-sm focus:outline-none"
              />
            </Field>
            <p className="text-xs text-faint">The video is silent: add music in Instagram when you post.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
