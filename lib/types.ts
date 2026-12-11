export type Tone = "indo-english" | "full-english" | "casual-indo";
export type Pronoun = "gue" | "aku";

export type SeriesId = "reflections" | "builder" | "discipline" | "glowup";

export type SeedKind = "tiny-happiness" | "just-learned" | "honest-struggle" | "other";

export interface Seed {
  title: string;
  quote: string;
  kind: SeedKind;
  why: string;
}

export type HookType = "deep-question" | "relatable-callout" | "honest-confession";

export interface Hook {
  type: HookType;
  text: string;
}

export interface Meaning {
  series: SeriesId;
  helpsSomeone: string;
  hooks: Hook[];
}

export interface Shot {
  clip: string;
  onScreen?: string;
}

export interface BrollScript {
  story: string;
  closingQuestion: string;
  shots: Shot[];
  onScreenText: string;
  voiceover: string;
}

export type MakeFormat = "broll" | "reel" | "carousel" | "short";

export interface ReelBeat {
  time: string;
  say: string;
  action: string;
  onScreen?: string;
}

export interface LongForm {
  title: string;
  minutes: number;
  intro: string;
  sections: { heading: string; minutes: number; points: string[]; bRoll?: string }[];
  outro: string;
  closingQuestion: string;
}

/** High-energy talking-head Reel: script + filming plan, no video. */
export interface ReelScript {
  durationSec: number;
  spokenHook: string;
  onScreenHook: string;
  beats: ReelBeat[];
  plan: { setting: string; camera: string; light: string; props: string[]; bRoll: string[]; tips: string[] };
  caption: string;
  closingQuestion: string;
  longForm?: LongForm;
}

export type Bg = "ink" | "charcoal" | "cream" | "purple" | "plum" | "sage" | "moss" | "terracotta" | "clay";
export type TextAlign = "left" | "center" | "right";
export type ContentFontId = "geist" | "jakarta" | "dm-sans" | "lora";
export type HighlightFontId = "same" | "playfair" | "montserrat" | "caveat" | "mono";
export type CaptionStyleId = "none" | "outline" | "pill" | "box" | "frame";

/** A sticker on a slide or video frame. `ref` is "svg:<id>", "text:<words>" or "emoji:<char>". x/y are the center in % of the frame; size is width in px of a 1080-wide frame. */
export interface PlacedSticker {
  id: string;
  ref: string;
  x: number;
  y: number;
  size: number;
  rotate: number;
  color: string;
}

export interface Slide {
  id: string;
  kind: "cover" | "step" | "takeaway" | "question";
  title: string;
  body: string;
  layout: "top" | "center" | "bottom";
  align: TextAlign;
  titleSize: number;
  bg: Bg;
  /** Easy-to-read content font. */
  contentFont?: ContentFontId;
  /** Highlight font for titles/hooks. */
  highlightFont?: HighlightFontId;
  /** Popular IG/TikTok caption treatment on the slide text. */
  captionStyle?: CaptionStyleId;
  /** Border or outline hex color for the caption style (defaults to theme accent / ink). */
  captionBorder?: string;
  /** Background photo behind the whole slide. */
  bgImage?: string;
  /** How dark the overlay on the background photo is, 0–90 (%). */
  bgDim?: number;
  /** A framed photo inside the slide. */
  image?: string;
  /** Legacy: "full" meant `image` was the background (moved to `bgImage` by normalizeSlide). */
  imageMode?: "full" | "frame";
  stickers: PlacedSticker[];
}

export interface CarouselDoc {
  slides: Slide[];
  caption: string;
  closingQuestion: string;
  related: string[];
}

/** A really short (4–12 s) silent text / quote video. */
export interface ShortVideoDoc {
  lines: string[];
  style: "quote" | "beats";
  durationSec: number;
  bg: Bg;
  media?: { url: string; type: "image" | "video" };
  textPos: "top" | "center" | "bottom";
  textAlign?: TextAlign;
  textSize: number;
  contentFont?: ContentFontId;
  highlightFont?: HighlightFontId;
  captionStyle?: CaptionStyleId;
  captionBorder?: string;
  stickers: PlacedSticker[];
  caption: string;
  closingQuestion: string;
  related: string[];
}

export type Column = "seeds" | "scripted" | "filmed" | "posted";
export type FormatTag = "Short-Form" | "Carousel" | "Long-Form";

export interface CanvaLink {
  designId: string;
  editUrl: string;
  syncedAt: string;
}

export interface Card {
  id: string;
  seed: Seed;
  column: Column;
  format: FormatTag;
  createdAt: string;
  series?: SeriesId;
  meaning?: Meaning;
  hook?: Hook;
  label?: string;
  episode?: number;
  script?: BrollScript;
  reel?: ReelScript;
  carousel?: CarouselDoc;
  short?: ShortVideoDoc;
  /** Linked Canva designs created via "Continue in Canva". */
  canva?: Partial<Record<"carousel" | "short", CanvaLink>>;
  postedAt?: string;
  /** A seed you've started on but not starred or scripted yet: kept in "In progress", hidden from the Board. */
  draft?: boolean;
  /** The hook text each format was written for, so a reopened card knows what's still current. */
  madeFor?: Partial<Record<MakeFormat, string>>;
  /** The format tab you were last on for this card. */
  lastFormat?: MakeFormat;
  /** The journal date the seed came from. */
  seedDate?: string;
  /** Last time anything on the card changed (for "Edited 2 days ago"). */
  updatedAt?: string;
  /** Started from a blank carousel or short video, without a seed or the AI. */
  blank?: boolean;
}

export interface StyleCard {
  hookShape: string;
  storyBeats: string;
  ending: string;
  pacing: string;
  honesty: string;
  visual: string;
  exampleHooks: string;
}

export interface Settings {
  tone: Tone;
  pronoun: Pronoun;
  myVoice: string;
  /** Your own handle, shown only in the Instagram-style previews. */
  handle: string;
  styleCards: Record<SeriesId, StyleCard>;
  seriesStart: Partial<Record<SeriesId, string>>;
}

export interface JournalMeta {
  /** YYYY-MM-DD → day counts for the 7-day tracker */
  done: Record<string, { words?: boolean; timer?: boolean }>;
}
