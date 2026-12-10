"use client";

import { forwardRef } from "react";
import { BGS } from "@/lib/palette";
import type { PlacedSticker, Slide } from "@/lib/types";
import { StickerEl } from "./shared";

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

const FONT = "var(--font-geist-sans), Arial, Helvetica, sans-serif";

/** One carousel slide at full size (1080×1350). This exact DOM is what gets exported to PNG. */
export const SlideView = forwardRef<
  HTMLDivElement,
  {
    slide: Slide;
    index: number;
    total: number;
    handle: string;
    selectedSticker?: string | null;
    onStickerDown?: (s: PlacedSticker) => (e: React.PointerEvent) => void;
    onBackgroundDown?: () => void;
  }
>(function SlideView({ slide, index, total, handle, selectedSticker, onStickerDown, onBackgroundDown }, ref) {
  const theme = BGS[slide.bg];
  const fullImage = slide.image && slide.imageMode === "full";
  const frameImage = slide.image && slide.imageMode === "frame";
  const text = fullImage ? "#F4F4F0" : theme.text;
  const justify = { top: "flex-start", center: "center", bottom: "flex-end" }[slide.layout];
  const isCover = slide.kind === "cover";

  const textBlock = (
    <div style={{ textAlign: slide.align, display: "flex", flexDirection: "column", gap: 28, alignItems: slide.align === "center" ? "center" : "flex-start" }}>
      {slide.kind === "step" && (
        <div style={{ fontFamily: "var(--font-geist-mono), monospace", fontSize: 34, color: fullImage ? "#F4F4F0" : theme.accent, opacity: 0.9 }}>
          {String(index).padStart(2, "0")}
        </div>
      )}
      {slide.kind === "takeaway" && (
        <div style={{ fontSize: 30, letterSpacing: 4, textTransform: "uppercase", color: fullImage ? "#F4F4F0" : theme.accent }}>honest takeaway</div>
      )}
      <div
        style={{
          fontSize: slide.titleSize,
          fontWeight: 700,
          lineHeight: 1.08,
          letterSpacing: -1.5,
          whiteSpace: "pre-wrap",
          maxWidth: slide.align === "center" ? 900 : 880,
        }}
      >
        {slide.title}
      </div>
      {slide.body && (
        <div style={{ fontSize: isCover ? 40 : 42, lineHeight: 1.4, opacity: 0.82, whiteSpace: "pre-wrap", maxWidth: 860 }}>{slide.body}</div>
      )}
    </div>
  );

  const frame = frameImage && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={slide.image}
      alt=""
      style={{ width: "100%", height: 620, objectFit: "cover", borderRadius: 28, border: `2px solid ${theme.text}22`, flexShrink: 0 }}
    />
  );

  return (
    <div
      ref={ref}
      onPointerDown={onBackgroundDown}
      style={{
        width: SLIDE_W,
        height: SLIDE_H,
        position: "relative",
        overflow: "hidden",
        background: theme.fill,
        color: text,
        fontFamily: FONT,
      }}
    >
      {fullImage && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.image} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                slide.layout === "top"
                  ? "linear-gradient(180deg, rgba(13,13,15,0.82) 0%, rgba(13,13,15,0.2) 60%, rgba(13,13,15,0.35) 100%)"
                  : slide.layout === "bottom"
                    ? "linear-gradient(0deg, rgba(13,13,15,0.85) 0%, rgba(13,13,15,0.2) 60%, rgba(13,13,15,0.3) 100%)"
                    : "rgba(13,13,15,0.55)",
            }}
          />
        </>
      )}

      <div
        style={{
          position: "absolute",
          inset: 0,
          padding: "110px 96px 130px",
          display: "flex",
          flexDirection: "column",
          justifyContent: justify,
          gap: 56,
        }}
      >
        {slide.layout === "bottom" && frame}
        {textBlock}
        {slide.layout !== "bottom" && frame}
      </div>

      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 56,
          display: "flex",
          justifyContent: "space-between",
          fontSize: 28,
          opacity: 0.55,
        }}
      >
        <span>@{handle}</span>
        <span>{isCover && total > 1 ? "swipe →" : `${index + 1}/${total}`}</span>
      </div>

      {slide.stickers.map((s) => (
        <StickerEl key={s.id} s={s} selected={selectedSticker === s.id} onPointerDown={onStickerDown?.(s)} />
      ))}
    </div>
  );
});
