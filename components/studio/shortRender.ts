import { BGS } from "@/lib/palette";
import { stickerSvg, svgDataUrl } from "@/lib/stickers";
import { contentFontSpec, highlightFontSpec, resolveCanvasFontFamily } from "@/lib/typography";
import type { PlacedSticker, ShortVideoDoc } from "@/lib/types";

/** Short video frame size (9:16). The preview and the exported video are both drawn by `drawFrame`. */
export const V_W = 1080;
export const V_H = 1920;

export interface ShortAssets {
  media?: HTMLImageElement | HTMLVideoElement;
  stickers: Map<string, { img: HTMLImageElement; w: number; h: number }>;
  font: string;
  highlightFont?: string;
}

export const stickerKey = (s: PlacedSticker) => `${s.ref}|${s.color}`;

export async function loadStickers(stickers: PlacedSticker[], into: ShortAssets["stickers"]): Promise<void> {
  await Promise.all(
    stickers.map(async (s) => {
      const key = stickerKey(s);
      if (into.has(key) || s.ref.startsWith("emoji:")) return;
      const asset = stickerSvg(s.ref, s.color);
      if (!asset) return;
      const img = new Image();
      img.src = svgDataUrl(asset.svg);
      await img.decode().catch(() => {});
      into.set(key, { img, w: asset.w, h: asset.h });
    }),
  );
}

/** Resolves the selected content & highlight fonts for HTML5 canvas text. */
export function resolveShortFonts(doc: Pick<ShortVideoDoc, "contentFont" | "highlightFont">): { font: string; highlightFont: string } {
  const cSpec = contentFontSpec(doc.contentFont);
  const hSpec = highlightFontSpec(doc.highlightFont, doc.contentFont);
  return {
    font: resolveCanvasFontFamily(cSpec),
    highlightFont: resolveCanvasFontFamily(hSpec),
  };
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, zoom: number) {
  if (!sw || !sh) return;
  const s = Math.max(V_W / sw, V_H / sh) * zoom;
  const w = sw * s;
  const h = sh * s;
  ctx.drawImage(src, (V_W - w) / 2, (V_H - h) / 2, w, h);
}

/** Draws the frame at time `t` seconds. */
export function drawFrame(ctx: CanvasRenderingContext2D, doc: ShortVideoDoc, t: number, assets: ShortAssets) {
  const theme = BGS[doc.bg];
  const D = doc.durationSec;
  ctx.save();
  ctx.fillStyle = theme.fill;
  ctx.fillRect(0, 0, V_W, V_H);

  const m = assets.media;
  if (m) {
    if (m instanceof HTMLVideoElement) drawCover(ctx, m, m.videoWidth, m.videoHeight, 1);
    else drawCover(ctx, m, m.naturalWidth, m.naturalHeight, 1 + 0.06 * (t / D));
    ctx.fillStyle = "rgba(13,13,15,0.45)";
    ctx.fillRect(0, 0, V_W, V_H);
  }
  const color = m ? "#F4F4F0" : theme.text;

  // Text
  const baseSize = doc.textSize;
  const align = doc.textAlign ?? "left";
  const textX = align === "center" ? V_W / 2 : align === "right" ? V_W - 100 : 100;
  const maxW = V_W - 200;
  const bodyFamily = assets.font;
  const hlFamily = assets.highlightFont ?? assets.font;
  const hlSpec = highlightFontSpec(doc.highlightFont, doc.contentFont);
  const hlWeight = hlSpec.weight ?? 700;
  const hlScale = doc.highlightFont === "caveat" ? 1.18 : 1;

  const captionStyle = doc.captionStyle ?? "none";
  const borderColor = doc.captionBorder || (captionStyle === "outline" ? "#0D0D0F" : m ? "#F4F4F0" : theme.accent);
  const isLightText = color.toUpperCase() === "#F4F4F0";

  const fontFor = (i: number) => {
    const isHl = i === 0;
    const sz = isHl ? Math.round(baseSize * hlScale) : baseSize;
    return {
      size: sz,
      lineH: sz * 1.18,
      font: `${isHl ? hlWeight : 600} ${sz}px ${isHl ? hlFamily : bodyFamily}`,
    };
  };

  ctx.textBaseline = "top";
  ctx.textAlign = align;

  const blocks = doc.lines.map((l, i) => {
    const f = fontFor(i);
    ctx.font = f.font;
    return { lines: wrap(ctx, l, maxW), ...f };
  });
  const gap = baseSize * (captionStyle === "none" || captionStyle === "outline" ? 0.6 : 0.85);
  const blockH = blocks.reduce((h, b) => h + b.lines.length * b.lineH, 0) + gap * Math.max(0, blocks.length - 1);
  // Keep text out of the bottom area where Reels shows the caption and buttons.
  let y = doc.textPos === "top" ? V_H * 0.16 : doc.textPos === "bottom" ? V_H * 0.68 - blockH : V_H * 0.42 - blockH / 2;

  const n = blocks.length;
  const span = Math.max(0.6, D - 1.2);
  blocks.forEach((b, i) => {
    const start = doc.style === "quote" ? 0.3 : 0.3 + (i * span) / n;
    const a = ease((t - start) / 0.6);
    if (a <= 0) {
      y += b.lines.length * b.lineH + gap;
      return;
    }
    ctx.globalAlpha = a;
    const lift = (1 - a) * 34;
    ctx.font = b.font;

    if (captionStyle === "pill" || captionStyle === "box" || captionStyle === "frame") {
      const widest = Math.min(maxW, Math.max(80, ...b.lines.map((line) => ctx.measureText(line).width)));
      const padX = 34;
      const padY = 20;
      const boxW = widest + padX * 2;
      const boxH = b.lines.length * b.lineH + padY * 2 - b.size * 0.16;
      const boxX = align === "center" ? V_W / 2 - boxW / 2 : align === "right" ? V_W - 100 - widest - padX : 100 - padX;
      const boxY = y + lift - padY;
      const radius = captionStyle === "pill" ? 32 : 20;

      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
      if (captionStyle === "pill") {
        ctx.fillStyle = isLightText ? "rgba(13, 13, 15, 0.56)" : "rgba(244, 244, 240, 0.72)";
        ctx.fill();
      } else if (captionStyle === "box") {
        ctx.fillStyle = isLightText ? "#0D0D0F" : "#F4F4F0";
        ctx.fill();
      }
      ctx.lineWidth = 4;
      ctx.strokeStyle = borderColor;
      ctx.stroke();
    }

    if (doc.style === "quote" && i === 0 && captionStyle === "none") {
      ctx.fillStyle = m ? "#A99BD4" : theme.accent;
      ctx.font = `700 ${b.size * 1.9}px ${hlFamily}`;
      ctx.fillText("“", textX, y - b.size * 1.25 + lift);
      ctx.font = b.font;
    }

    ctx.fillStyle = color;
    for (const line of b.lines) {
      if (captionStyle === "outline") {
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(8, Math.round(b.size * 0.14));
        ctx.strokeStyle = borderColor;
        ctx.strokeText(line, textX, y + lift);
      }
      ctx.fillText(line, textX, y + lift);
      y += b.lineH;
    }
    y += gap;
  });
  ctx.globalAlpha = 1;

  // Stickers
  const sa = ease((t - 0.6) / 0.5);
  for (const s of doc.stickers) {
    ctx.save();
    ctx.globalAlpha = sa;
    ctx.translate((s.x / 100) * V_W, (s.y / 100) * V_H);
    ctx.rotate((s.rotate * Math.PI) / 180);
    if (s.ref.startsWith("emoji:")) {
      ctx.font = `${s.size * 0.85}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.ref.slice(6), 0, 0);
    } else {
      const asset = assets.stickers.get(stickerKey(s));
      if (asset) {
        const h = (s.size * asset.h) / asset.w;
        ctx.drawImage(asset.img, -s.size / 2, -h / 2, s.size, h);
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Finds the top-most sticker under a point (frame px). */
export function hitSticker(doc: ShortVideoDoc, x: number, y: number): PlacedSticker | null {
  for (let i = doc.stickers.length - 1; i >= 0; i--) {
    const s = doc.stickers[i];
    const cx = (s.x / 100) * V_W;
    const cy = (s.y / 100) * V_H;
    const r = Math.max(60, s.size / 2);
    if (Math.abs(x - cx) <= r && Math.abs(y - cy) <= r) return s;
  }
  return null;
}

/** Best recording format this browser supports: MP4 if possible, else WebM. */
export function pickRecorderType(): { mime: string; ext: "mp4" | "webm" } | null {
  const options: { mime: string; ext: "mp4" | "webm" }[] = [
    { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  return options.find((o) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(o.mime)) ?? null;
}
