"use client";

import { toPng } from "html-to-image";
import JSZip from "jszip";
import { useEffect, useRef, useState } from "react";
import { blankSlide } from "@/lib/docs";
import { INKS } from "@/lib/palette";
import type { CarouselDoc, PlacedSticker, SeriesId, Slide } from "@/lib/types";
import { Button, ErrorNote, Segmented } from "../ui";
import { IgCarouselPreview } from "./IgPreview";
import { BgSwatches, downloadBlob, Field, Scaled, slug, StickerLibrary, uploadFile, useStickerDrag, useWidth } from "./shared";
import { SLIDE_H, SLIDE_W, SlideView } from "./SlideView";

const KIND_LABEL: Record<Slide["kind"], string> = { cover: "Cover", step: "Step", takeaway: "Takeaway", question: "Question" };

async function imagesReady(node: HTMLElement) {
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {}))),
  );
}

export default function CarouselStudio(props: {
  title: string;
  doc: CarouselDoc;
  handle: string;
  series?: SeriesId;
  onChange: (doc: CarouselDoc) => void;
  onClose: () => void;
}) {
  const [doc, setDoc] = useState(props.doc);
  const [sel, setSel] = useState(0);
  const [selSticker, setSelSticker] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportIdx, setExportIdx] = useState<number[] | null>(null);
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [stageRef, stageW] = useWidth<HTMLDivElement>();
  const [stageH, setStageH] = useState(600);
  const fileRef = useRef<HTMLInputElement>(null);

  const slide = doc.slides[Math.min(sel, doc.slides.length - 1)];
  const sticker = slide?.stickers.find((s) => s.id === selSticker) ?? null;

  const docRef = useRef(doc);
  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  function commit(next: CarouselDoc) {
    docRef.current = next;
    setDoc(next);
    props.onChange(next);
  }
  function patchSlide(p: Partial<Slide>) {
    commit({ ...doc, slides: doc.slides.map((s, i) => (i === sel ? { ...s, ...p } : s)) });
  }
  function patchSticker(id: string, p: Partial<PlacedSticker>) {
    patchSlide({ stickers: slide.stickers.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  }

  // Fit the slide to the stage height.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStageH(e.contentRect.height));
    ro.observe(el);
    return () => ro.disconnect();
  }, [stageRef, mode]);
  const shownW = Math.max(200, Math.min(stageW - 32, (stageH - 32) * (SLIDE_W / SLIDE_H)));
  const scale = shownW / SLIDE_W;

  const onStickerDown = useStickerDrag({
    scale,
    frameW: SLIDE_W,
    frameH: SLIDE_H,
    // Read the latest doc from a ref (pointer moves arrive faster than renders), then commit from the event.
    onMove: (id, x, y) => {
      const d = docRef.current;
      const next = { ...d, slides: d.slides.map((s, i) => (i === sel ? { ...s, stickers: s.stickers.map((st) => (st.id === id ? { ...st, x, y } : st)) } : s)) };
      docRef.current = next;
      commit(next);
    },
  });

  // Delete key removes the selected sticker.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input, textarea, select");
      if (typing || !selSticker) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        patchSlide({ stickers: slide.stickers.filter((s) => s.id !== selSticker) });
        setSelSticker(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function addSticker(ref: string) {
    const s: PlacedSticker = {
      id: Math.random().toString(36).slice(2, 9),
      ref,
      x: 50 + (Math.random() * 20 - 10),
      y: 68 + (Math.random() * 12 - 6), // lower half, clear of a top title
      size: ref.startsWith("text:") ? 260 : ref.startsWith("emoji:") ? 120 : 150,
      rotate: Math.round(Math.random() * 16 - 8),
      color: INKS[2 + Math.floor(Math.random() * 4)],
    };
    patchSlide({ stickers: [...slide.stickers, s] });
    setSelSticker(s.id);
  }

  function moveSlide(from: number, to: number) {
    if (to < 0 || to >= doc.slides.length) return;
    const slides = [...doc.slides];
    const [x] = slides.splice(from, 1);
    slides.splice(to, 0, x);
    commit({ ...doc, slides });
    setSel(to);
  }

  async function onUpload(file: File) {
    setBusy("Uploading…");
    setError(null);
    try {
      const up = await uploadFile(file);
      if (up.type !== "image") throw new Error("Carousel slides take images. Use Short video for clips.");
      patchSlide({ image: up.url });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  // Export: render the chosen slides off-screen at full size, then turn each into a PNG.
  async function runExport(indices: number[]) {
    setError(null);
    setBusy(indices.length > 1 ? "Making PNGs…" : "Making PNG…");
    setSelSticker(null);
    setExportIdx(indices);
  }
  useEffect(() => {
    if (!exportIdx) return;
    let cancelled = false;
    (async () => {
      try {
        await document.fonts.ready;
        const pngs: { name: string; data: string }[] = [];
        for (let k = 0; k < exportIdx.length; k++) {
          const node = exportRefs.current[k];
          if (!node) continue;
          await imagesReady(node);
          const data = await toPng(node, { width: SLIDE_W, height: SLIDE_H, pixelRatio: 1, cacheBust: true });
          pngs.push({ name: `slide-${String(exportIdx[k] + 1).padStart(2, "0")}.png`, data });
        }
        if (cancelled) return;
        const base = slug(doc.slides[0]?.title ?? props.title);
        if (pngs.length === 1) {
          downloadBlob(await (await fetch(pngs[0].data)).blob(), `${base}-${pngs[0].name}`);
        } else {
          const zip = new JSZip();
          for (const p of pngs) zip.file(p.name, p.data.split(",")[1], { base64: true });
          zip.file("caption.txt", [doc.caption, doc.closingQuestion].filter(Boolean).join("\n\n"));
          downloadBlob(await zip.generateAsync({ type: "blob" }), `${base}-carousel.zip`);
        }
      } catch (e) {
        setError(`Export failed: ${(e as Error).message}`);
      } finally {
        if (!cancelled) {
          setExportIdx(null);
          setBusy(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [exportIdx, doc, props.title]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-canvas">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <div className="mr-2">
          <h2 className="text-sm font-semibold">Carousel Studio</h2>
          <p className="max-w-xs truncate text-xs text-faint">{props.title}</p>
        </div>
        <Segmented
          label="Mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setSelSticker(null);
          }}
          options={[
            { value: "edit", label: "Edit" },
            { value: "preview", label: "Instagram preview" },
          ]}
        />
        {busy && <span className="animate-pulse text-xs text-mute">{busy}</span>}
        <div className="ml-auto flex items-center gap-2">
          {mode === "edit" && (
            <>
              <Button onClick={() => runExport([sel])} disabled={!!busy}>
                Download this slide
              </Button>
              <Button onClick={() => runExport(doc.slides.map((_, i) => i))} disabled={!!busy}>
                Download all (.zip)
              </Button>
            </>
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

      {mode === "preview" ? (
        <div className="flex flex-1 items-start justify-center overflow-y-auto p-6">
          <IgCarouselPreview
            handle={props.handle}
            width={380}
            caption={doc.caption}
            question={doc.closingQuestion}
            slides={doc.slides.map((s, i) => (
              <Scaled key={s.id} naturalWidth={SLIDE_W} naturalHeight={SLIDE_H} width={380}>
                <SlideView slide={s} index={i} total={doc.slides.length} handle={props.handle} />
              </Scaled>
            ))}
          />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[170px_1fr_340px]">
          {/* Slide list */}
          <aside className="space-y-3 overflow-y-auto border-r border-line p-3">
            {doc.slides.map((s, i) => (
              <div key={s.id} className="group">
                <button
                  onClick={() => {
                    setSel(i);
                    setSelSticker(null);
                  }}
                  className={`block overflow-hidden rounded-md border ${i === sel ? "border-purple" : "border-line hover:border-ink/30"}`}
                >
                  <Scaled naturalWidth={SLIDE_W} naturalHeight={SLIDE_H} width={140}>
                    <SlideView slide={s} index={i} total={doc.slides.length} handle={props.handle} />
                  </Scaled>
                </button>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-faint">
                  <span>
                    {i + 1} · {KIND_LABEL[s.kind]}
                  </span>
                  <span className="ml-auto hidden gap-1.5 group-hover:flex">
                    <button title="Move up" onClick={() => moveSlide(i, i - 1)} className="hover:text-ink">
                      ↑
                    </button>
                    <button title="Move down" onClick={() => moveSlide(i, i + 1)} className="hover:text-ink">
                      ↓
                    </button>
                    {doc.slides.length > 1 && (
                      <button
                        title="Delete slide"
                        onClick={() => {
                          commit({ ...doc, slides: doc.slides.filter((_, k) => k !== i) });
                          setSel(Math.max(0, Math.min(sel, doc.slides.length - 2)));
                        }}
                        className="hover:text-terracotta"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                </div>
              </div>
            ))}
            {doc.slides.length < 10 && (
              <button
                onClick={() => {
                  const slides = [...doc.slides];
                  slides.splice(sel + 1, 0, blankSlide("step"));
                  commit({ ...doc, slides });
                  setSel(sel + 1);
                }}
                className="w-[140px] rounded-md border border-dashed border-line py-2 text-xs text-mute hover:text-ink"
              >
                + Add slide
              </button>
            )}
          </aside>

          {/* Stage */}
          <div ref={stageRef} className="flex min-h-0 items-center justify-center overflow-hidden p-4" onPointerDown={() => setSelSticker(null)}>
            {slide && (
              <div className="shadow-2xl shadow-black/60" onPointerDown={(e) => e.stopPropagation()}>
                <Scaled naturalWidth={SLIDE_W} naturalHeight={SLIDE_H} width={shownW}>
                  <SlideView
                    slide={slide}
                    index={sel}
                    total={doc.slides.length}
                    handle={props.handle}
                    selectedSticker={selSticker}
                    onBackgroundDown={() => setSelSticker(null)}
                    onStickerDown={(s) => (e) => {
                      setSelSticker(s.id);
                      onStickerDown(s)(e);
                    }}
                  />
                </Scaled>
              </div>
            )}
          </div>

          {/* Panel */}
          <aside className="space-y-5 overflow-y-auto border-l border-line p-4">
            {sticker ? (
              <section className="space-y-3 rounded-lg border border-purple/40 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Sticker</p>
                  <button onClick={() => setSelSticker(null)} className="text-xs text-faint hover:text-ink">
                    back to slide
                  </button>
                </div>
                <Field label={`Size · ${sticker.size}px`}>
                  <input type="range" min={40} max={700} value={sticker.size} onChange={(e) => patchSticker(sticker.id, { size: +e.target.value })} className="w-full" />
                </Field>
                <Field label={`Rotate · ${sticker.rotate}°`}>
                  <input type="range" min={-45} max={45} value={sticker.rotate} onChange={(e) => patchSticker(sticker.id, { rotate: +e.target.value })} className="w-full" />
                </Field>
                {!sticker.ref.startsWith("emoji:") && (
                  <Field label="Color">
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
                  </Field>
                )}
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      const copy = { ...sticker, id: Math.random().toString(36).slice(2, 9), x: Math.min(95, sticker.x + 6), y: Math.min(95, sticker.y + 6) };
                      patchSlide({ stickers: [...slide.stickers, copy] });
                      setSelSticker(copy.id);
                    }}
                  >
                    Duplicate
                  </Button>
                  <Button
                    onClick={() => {
                      patchSlide({ stickers: slide.stickers.filter((s) => s.id !== sticker.id) });
                      setSelSticker(null);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </section>
            ) : (
              slide && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">
                      Slide {sel + 1} {slide.kind === "cover" && <span className="text-faint">· cover (hook)</span>}
                    </p>
                    <select
                      value={slide.kind}
                      onChange={(e) => patchSlide({ kind: e.target.value as Slide["kind"] })}
                      className="rounded-md border border-line bg-surface px-2 py-1 text-xs"
                    >
                      {Object.entries(KIND_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field label={slide.kind === "cover" ? "Hook" : "Title"}>
                    <textarea
                      value={slide.title}
                      onChange={(e) => patchSlide({ title: e.target.value })}
                      rows={3}
                      className="w-full resize-y rounded-md border border-line p-2 text-sm focus:outline-none"
                    />
                  </Field>
                  <Field label="Text">
                    <textarea
                      value={slide.body}
                      onChange={(e) => patchSlide({ body: e.target.value })}
                      rows={4}
                      className="w-full resize-y rounded-md border border-line p-2 text-sm focus:outline-none"
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Segmented
                      label="Layout"
                      value={slide.layout}
                      onChange={(layout) => patchSlide({ layout })}
                      options={[
                        { value: "top", label: "Top" },
                        { value: "center", label: "Center" },
                        { value: "bottom", label: "Bottom" },
                      ]}
                    />
                    <Segmented
                      label="Align"
                      value={slide.align}
                      onChange={(align) => patchSlide({ align })}
                      options={[
                        { value: "left", label: "Left" },
                        { value: "center", label: "Center" },
                      ]}
                    />
                  </div>
                  <Field label={`Title size · ${slide.titleSize}`}>
                    <input type="range" min={40} max={150} value={slide.titleSize} onChange={(e) => patchSlide({ titleSize: +e.target.value })} className="w-full" />
                  </Field>
                  <Field label="Background">
                    <BgSwatches value={slide.bg} onChange={(bg) => patchSlide({ bg })} />
                  </Field>
                  <Field label="Your image">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void onUpload(f);
                        e.target.value = "";
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button onClick={() => fileRef.current?.click()}>{slide.image ? "Replace image" : "Upload image"}</Button>
                      {slide.image && (
                        <>
                          <Segmented
                            label="Image mode"
                            value={slide.imageMode}
                            onChange={(imageMode) => patchSlide({ imageMode })}
                            options={[
                              { value: "full", label: "Full bleed" },
                              { value: "frame", label: "Photo frame" },
                            ]}
                          />
                          <button onClick={() => patchSlide({ image: undefined })} className="text-xs text-faint hover:text-terracotta">
                            remove
                          </button>
                        </>
                      )}
                    </div>
                  </Field>
                </section>
              )
            )}

            <section>
              <p className="mb-2 text-sm font-medium">Stickers</p>
              <StickerLibrary related={doc.related} series={props.series} onPick={addSticker} />
              <p className="mt-2 text-xs text-faint">Click to add · drag on the slide · Delete key removes</p>
            </section>

            <section className="space-y-3 border-t border-line pt-4">
              <Field label="Caption">
                <textarea
                  value={doc.caption}
                  onChange={(e) => commit({ ...doc, caption: e.target.value })}
                  rows={4}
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
            </section>
          </aside>
        </div>
      )}

      {/* Off-screen full-size slides for export: plain slides, no Instagram frame. */}
      {exportIdx && (
        <div style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }} aria-hidden>
          {exportIdx.map((idx, k) => (
            <SlideView
              key={doc.slides[idx].id}
              ref={(el) => {
                exportRefs.current[k] = el;
              }}
              slide={doc.slides[idx]}
              index={idx}
              total={doc.slides.length}
              handle={props.handle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
