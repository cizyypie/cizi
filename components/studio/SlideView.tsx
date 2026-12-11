"use client";

import { forwardRef } from "react";
import { BGS } from "@/lib/palette";
import { normalizeSlide } from "@/lib/progress";
import { contentFontSpec, fontCssFamily, highlightFontSpec } from "@/lib/typography";
import type { PlacedSticker, Slide } from "@/lib/types";
import { StickerEl } from "./shared";

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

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
>(function SlideView({ slide: raw, index, total, handle, selectedSticker, onStickerDown, onBackgroundDown }, ref) {
  const slide = normalizeSlide(raw);
  const theme = BGS[slide.bg];
  const fullImage = Boolean(slide.bgImage);
  const frameImage = Boolean(slide.image);
  const dim = Math.min(90, Math.max(0, slide.bgDim ?? 55)) / 100;
  const shade = (a: number) => `rgba(13,13,15,${Math.min(0.95, a).toFixed(3)})`;
  const text = fullImage ? "#F4F4F0" : theme.text;
  const justify = { top: "flex-start", center: "center", bottom: "flex-end" }[slide.layout];
  const isCover = slide.kind === "cover";
  const contentSpec = contentFontSpec(slide.contentFont);
  const highlightSpec = highlightFontSpec(slide.highlightFont, slide.contentFont);
  const bodyFont = fontCssFamily(contentSpec);
  const titleFont = fontCssFamily(highlightSpec);
  const alignItems = slide.align === "center" ? "center" : slide.align === "right" ? "flex-end" : "flex-start";

  const captionStyle = slide.captionStyle ?? "none";
  const borderColor = slide.captionBorder || (captionStyle === "outline" ? "#0D0D0F" : fullImage ? "#F4F4F0" : theme.accent);
  const isLightText = text.toUpperCase() === "#F4F4F0";

  const outlineStyle: React.CSSProperties | undefined =
    captionStyle === "outline"
      ? {
          WebkitTextStroke: `4px ${borderColor}`,
          paintOrder: "stroke fill",
          textShadow: `0 4px 16px ${borderColor}66`,
        }
      : undefined;

  const captionBoxStyle: React.CSSProperties =
    captionStyle === "pill"
      ? {
          background: isLightText ? "rgba(13, 13, 15, 0.56)" : "rgba(244, 244, 240, 0.72)",
          border: `3px solid ${borderColor}`,
          borderRadius: 36,
          padding: "36px 44px",
        }
      : captionStyle === "box"
        ? {
            background: isLightText ? "#0D0D0F" : "#F4F4F0",
            border: `4px solid ${borderColor}`,
            borderRadius: 24,
            padding: "38px 46px",
          }
        : captionStyle === "frame"
          ? {
              border: `4px solid ${borderColor}`,
              borderRadius: 24,
              padding: "34px 44px",
            }
          : {};

  const textBlock = (
    <div style={{ textAlign: slide.align, display: "flex", flexDirection: "column", gap: 28, alignItems, ...captionBoxStyle }}>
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
          fontFamily: titleFont,
          fontSize: slide.highlightFont === "caveat" ? Math.round(slide.titleSize * 1.18) : slide.titleSize,
          fontWeight: highlightSpec.weight ?? 700,
          lineHeight: slide.highlightFont === "caveat" ? 1.05 : 1.08,
          letterSpacing: slide.highlightFont === "caveat" ? 0 : -1.5,
          whiteSpace: "pre-wrap",
          maxWidth: slide.align === "center" ? 900 : 880,
          ...outlineStyle,
        }}
      >
        {slide.title}
      </div>
      {slide.body && (
        <div
          style={{
            fontFamily: bodyFont,
            fontSize: isCover ? 40 : 42,
            lineHeight: 1.4,
            opacity: captionStyle === "outline" ? 0.96 : 0.84,
            whiteSpace: "pre-wrap",
            maxWidth: 860,
            ...(captionStyle === "outline" ? { WebkitTextStroke: `2.5px ${borderColor}`, paintOrder: "stroke fill" } : {}),
          }}
        >
          {slide.body}
        </div>
      )}
    </div>
  );

  const frame = frameImage && (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={slide.image}
      alt=""
      style={{ width: "100%", height: 620, objectFit: "cover", borderRadius: 28, border: `2px solid ${text}22`, flexShrink: 0 }}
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
        fontFamily: bodyFont,
      }}
    >
      {fullImage && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.bgImage} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <div
            style={{
              position: "absolute",
              inset: 0,
              // Darker behind the text so it stays readable; the slider sets how dark.
              background:
                slide.layout === "top"
                  ? `linear-gradient(180deg, ${shade(dim * 1.5)} 0%, ${shade(dim * 0.4)} 60%, ${shade(dim * 0.6)} 100%)`
                  : slide.layout === "bottom"
                    ? `linear-gradient(0deg, ${shade(dim * 1.5)} 0%, ${shade(dim * 0.4)} 60%, ${shade(dim * 0.6)} 100%)`
                    : shade(dim),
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
