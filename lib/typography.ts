import type { CaptionStyleId, ContentFontId, HighlightFontId, TextAlign } from "./types";

export const TEXT_ALIGNS: { id: TextAlign; label: string }[] = [
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
];

export interface FontOption<T extends string> {
  id: T;
  label: string;
  hint: string;
  cssVar?: string;
  fallback: string;
  pptxFace: string;
  weight?: number;
}

/** Easy-to-read content fonts matched to the app's creator styles. */
export const CONTENT_FONTS: FontOption<ContentFontId>[] = [
  { id: "geist", label: "Geist", hint: "Clean", cssVar: "--font-geist-sans", fallback: "Arial, Helvetica, sans-serif", pptxFace: "Arial" },
  { id: "jakarta", label: "Jakarta", hint: "Soft", cssVar: "--font-jakarta", fallback: "Arial, sans-serif", pptxFace: "Calibri" },
  { id: "dm-sans", label: "DM Sans", hint: "Minimal", cssVar: "--font-dm-sans", fallback: "Arial, sans-serif", pptxFace: "Arial" },
  { id: "lora", label: "Lora", hint: "Serif", cssVar: "--font-lora", fallback: "Georgia, serif", pptxFace: "Georgia" },
];

/** Highlight fonts for hooks, titles, and callouts. */
export const HIGHLIGHT_FONTS: FontOption<HighlightFontId>[] = [
  { id: "same", label: "Same", hint: "Match body", fallback: "Arial, sans-serif", pptxFace: "Arial" },
  { id: "playfair", label: "Playfair", hint: "Editorial", cssVar: "--font-playfair", fallback: "Georgia, serif", pptxFace: "Georgia", weight: 700 },
  { id: "montserrat", label: "Montserrat", hint: "Bold", cssVar: "--font-montserrat", fallback: "Arial, sans-serif", pptxFace: "Arial Black", weight: 800 },
  { id: "caveat", label: "Caveat", hint: "Handwritten", cssVar: "--font-caveat", fallback: "cursive", pptxFace: "Comic Sans MS", weight: 700 },
  { id: "mono", label: "Mono", hint: "Builder", cssVar: "--font-geist-mono", fallback: "monospace", pptxFace: "Courier New", weight: 700 },
];

/** Popular IG/TikTok caption box & outline styles. */
export const CAPTION_STYLES: { id: CaptionStyleId; label: string }[] = [
  { id: "none", label: "Clean" },
  { id: "outline", label: "Outline" },
  { id: "pill", label: "Soft pill" },
  { id: "box", label: "Solid box" },
  { id: "frame", label: "Frame" },
];

export function contentFontSpec(id?: ContentFontId): FontOption<ContentFontId> {
  return CONTENT_FONTS.find((f) => f.id === id) ?? CONTENT_FONTS[0];
}

export function highlightFontSpec(highlight?: HighlightFontId, content?: ContentFontId): FontOption<string> {
  if (!highlight || highlight === "same") return contentFontSpec(content);
  return HIGHLIGHT_FONTS.find((f) => f.id === highlight) ?? contentFontSpec(content);
}

export function fontCssFamily(spec: Pick<FontOption<string>, "cssVar" | "fallback">): string {
  return spec.cssVar ? `var(${spec.cssVar}), ${spec.fallback}` : spec.fallback;
}

/** Resolves a CSS variable font name for HTML5 Canvas `ctx.font` (browser only). */
export function resolveCanvasFontFamily(spec: Pick<FontOption<string>, "cssVar" | "fallback">): string {
  if (typeof document === "undefined" || !spec.cssVar) return spec.fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(spec.cssVar).trim();
  return val ? `${val}, ${spec.fallback}` : spec.fallback;
}
