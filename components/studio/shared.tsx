"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BGS, INKS } from "@/lib/palette";
import { LIBRARY, relatedFor, stickerSvg, svgDataUrl } from "@/lib/stickers";
import { CAPTION_STYLES, CONTENT_FONTS, fontCssFamily, HIGHLIGHT_FONTS } from "@/lib/typography";
import type { Bg, CaptionStyleId, ContentFontId, HighlightFontId, PlacedSticker, SeriesId } from "@/lib/types";

/** Renders `children` (laid out at naturalWidth × naturalHeight px) scaled to fit `width`. */
export function Scaled(props: { naturalWidth: number; naturalHeight: number; width: number; children: ReactNode; className?: string }) {
  const scale = props.width / props.naturalWidth;
  return (
    <div className={props.className} style={{ width: props.width, height: props.naturalHeight * scale, overflow: "hidden", position: "relative" }}>
      <div style={{ width: props.naturalWidth, height: props.naturalHeight, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {props.children}
      </div>
    </div>
  );
}

/** Width of an element, kept up to date. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** A sticker as DOM, positioned inside a frame that is `frameW` px wide. */
export function StickerEl(props: {
  s: PlacedSticker;
  selected?: boolean;
  onPointerDown?: (e: React.PointerEvent) => void;
}) {
  const { s } = props;
  const style: React.CSSProperties = {
    position: "absolute",
    left: `${s.x}%`,
    top: `${s.y}%`,
    width: s.size,
    transform: `translate(-50%, -50%) rotate(${s.rotate}deg)`,
    cursor: props.onPointerDown ? "grab" : undefined,
    outline: props.selected ? "3px dashed #A99BD4" : undefined,
    outlineOffset: 8,
    touchAction: "none",
    userSelect: "none",
  };
  if (s.ref.startsWith("emoji:")) {
    return (
      <span style={{ ...style, fontSize: s.size * 0.85, lineHeight: 1, textAlign: "center" }} onPointerDown={props.onPointerDown}>
        {s.ref.slice(6)}
      </span>
    );
  }
  const asset = stickerSvg(s.ref, s.color);
  if (!asset) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL, exported with the slide
    <img src={svgDataUrl(asset.svg)} alt="" draggable={false} style={style} onPointerDown={props.onPointerDown} />
  );
}

/**
 * Drag stickers inside a frame. `scale` = shown px per frame px; frame is frameW × frameH frame px.
 * Calls onMove with the new center in % of the frame.
 */
export function useStickerDrag(opts: {
  scale: number;
  frameW: number;
  frameH: number;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });
  return (s: PlacedSticker) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const start = { px: e.clientX, py: e.clientY, x: s.x, y: s.y };
    const move = (ev: PointerEvent) => {
      const o = optsRef.current;
      const dx = ((ev.clientX - start.px) / o.scale / o.frameW) * 100;
      const dy = ((ev.clientY - start.py) / o.scale / o.frameH) * 100;
      o.onMove(s.id, Math.min(100, Math.max(0, start.x + dx)), Math.min(100, Math.max(0, start.y + dy)));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
}

function LibraryThumb({ sref: r, onPick }: { sref: string; onPick: (ref: string) => void }) {
  const isEmoji = r.startsWith("emoji:");
  const asset = isEmoji ? null : stickerSvg(r, r.startsWith("text:") ? "#A99BD4" : "#F4F4F0");
  return (
    <button
      onClick={() => onPick(r)}
      title={r.slice(r.indexOf(":") + 1)}
      className={`flex items-center justify-center rounded-md border border-line hover:border-ink/30 hover:bg-ink/5 ${
        r.startsWith("text:") ? "col-span-2 h-12 px-2" : "h-12"
      }`}
    >
      {isEmoji ? (
        <span className="text-2xl">{r.slice(6)}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        asset && <img src={svgDataUrl(asset.svg)} alt="" className={r.startsWith("text:") ? "max-h-8 max-w-full" : "h-8 w-8"} />
      )}
    </button>
  );
}

type LibTab = "related" | "icons" | "text" | "emoji";

/** Sticker picker: Related (AI picks + series icons) first, then the full library. */
export function StickerLibrary(props: { related: string[]; series?: SeriesId; onPick: (ref: string) => void }) {
  const [tab, setTab] = useState<LibTab>("related");
  const [q, setQ] = useState("");
  const related = [...new Set([...props.related, ...relatedFor(props.series)])];
  const all: Record<LibTab, string[]> = {
    related,
    icons: LIBRARY.filter((s) => s.ref.startsWith("svg:")).map((s) => s.ref),
    text: LIBRARY.filter((s) => s.ref.startsWith("text:")).map((s) => s.ref),
    emoji: LIBRARY.filter((s) => s.ref.startsWith("emoji:")).map((s) => s.ref),
  };
  const list = all[tab].filter((r) => !q || r.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1 text-xs">
        {(["related", "icons", "text", "emoji"] as LibTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded px-2 py-1 capitalize ${tab === t ? "bg-ink/10 text-ink" : "text-mute hover:text-ink"}`}
          >
            {t} <span className="text-faint">{all[t].length}</span>
          </button>
        ))}
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search stickers"
        className="mb-2 w-full rounded-md border border-line px-2 py-1 text-xs placeholder:text-faint focus:outline-none"
      />
      <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
        {list.map((r) => (
          <LibraryThumb key={r} sref={r} onPick={props.onPick} />
        ))}
      </div>
    </div>
  );
}

export function BgSwatches(props: { value: Bg; onChange: (b: Bg) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(Object.keys(BGS) as Bg[]).map((b) => (
        <button
          key={b}
          title={BGS[b].label}
          onClick={() => props.onChange(b)}
          className={`h-7 w-7 rounded-full border ${props.value === b ? "border-ink ring-2 ring-ink/40" : "border-line"}`}
          style={{ background: BGS[b].fill }}
        />
      ))}
    </div>
  );
}

export function Field(props: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-faint">{props.label}</span>
      {props.children}
    </label>
  );
}

/** Upload one image or video to data/uploads; returns its URL. */
export async function uploadFile(file: File): Promise<{ url: string; type: "image" | "video" }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/uploads", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "post"
  );
}

/** Generic Instagram-style action icons (drawn here, not Instagram's assets). */
export const IgIcon = {
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  comment: <path d="M20 12a8 8 0 1 1-3.2-6.4A8 8 0 0 1 20 12zM20 20l-2.5-3" />,
  send: <path d="M21 4L3 11l7 2.5L13 21z M10 13.5L21 4" />,
  save: <path d="M6 4h12v16l-6-4.5L6 20z" />,
  more: (
    <g>
      <circle cx="5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="19" cy="12" r="1.3" />
    </g>
  ),
};

export function Icon({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </svg>
  );
}

/** Compact curated font pickers (content + highlight) and popular caption/border controls. */
export function TypographyControls(props: {
  contentFont?: ContentFontId;
  highlightFont?: HighlightFontId;
  captionStyle?: CaptionStyleId;
  captionBorder?: string;
  onContentFont: (font: ContentFontId) => void;
  onHighlightFont: (font: HighlightFontId) => void;
  onCaptionStyle: (style: CaptionStyleId) => void;
  onCaptionBorder: (color?: string) => void;
  extraAction?: ReactNode;
}) {
  const cf = props.contentFont ?? "geist";
  const hf = props.highlightFont ?? "same";
  const cs = props.captionStyle ?? "none";

  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1.5 block text-xs text-faint">Content font</span>
        <div className="flex flex-wrap gap-1.5">
          {CONTENT_FONTS.map((f) => (
            <button
              key={f.id}
              onClick={() => props.onContentFont(f.id)}
              title={`${f.label} (${f.hint})`}
              style={{ fontFamily: fontCssFamily(f) }}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                cf === f.id ? "border-purple bg-purple/15 text-ink" : "border-line text-mute hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs text-faint">Highlight font</span>
        <div className="flex flex-wrap gap-1.5">
          {HIGHLIGHT_FONTS.map((f) => (
            <button
              key={f.id}
              onClick={() => props.onHighlightFont(f.id)}
              title={`${f.label} (${f.hint})`}
              style={f.id === "same" ? undefined : { fontFamily: fontCssFamily(f) }}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                hf === f.id ? "border-purple bg-purple/15 text-ink" : "border-line text-mute hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs text-faint">Caption style</span>
        <div className="flex flex-wrap gap-1.5">
          {CAPTION_STYLES.map((s) => (
            <button
              key={s.id}
              onClick={() => props.onCaptionStyle(s.id)}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                cs === s.id ? "border-purple bg-purple/15 text-ink" : "border-line text-mute hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {cs !== "none" && (
        <div>
          <span className="mb-1.5 block text-xs text-faint">{cs === "outline" ? "Outline color" : "Border color"}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => props.onCaptionBorder(undefined)}
              title="Auto (theme accent)"
              className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                !props.captionBorder ? "border-purple bg-purple/15 text-ink" : "border-line text-mute hover:text-ink"
              }`}
            >
              Auto
            </button>
            {INKS.map((c) => (
              <button
                key={c}
                onClick={() => props.onCaptionBorder(c)}
                title={c}
                className={`h-5 w-5 rounded-full border ${props.captionBorder === c ? "ring-2 ring-purple" : "border-line"}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
      )}

      {props.extraAction}
    </div>
  );
}
