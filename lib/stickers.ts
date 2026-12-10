import type { PlacedSticker, SeriesId } from "./types";

/**
 * Built-in sticker library, drawn for this app (no third-party art).
 * Refs: "svg:<id>", "text:<words>", "emoji:<char>".
 */

type Tag = SeriesId | "doodle" | "life";

interface Icon {
  id: string;
  tags: Tag[];
  body: string;
}

// 64×64, stroked with the sticker color. `F` marks a filled detail.
const F = 'fill="C"';
const ICONS: Icon[] = [
  // tech / builder
  { id: "laptop", tags: ["builder"], body: '<rect x="12" y="16" width="40" height="26" rx="3"/><path d="M6 48h52l-4 5H10z"/>' },
  { id: "terminal", tags: ["builder"], body: '<rect x="8" y="12" width="48" height="40" rx="5"/><path d="M17 26l8 6-8 6M30 40h14"/>' },
  { id: "code", tags: ["builder"], body: '<path d="M24 18L10 32l14 14M40 18l14 14-14 14M35 12l-6 40"/>' },
  { id: "cursor", tags: ["builder"], body: '<path d="M18 10l30 22-13 3 8 15-6 3-8-15-11 9z"/>' },
  { id: "bug", tags: ["builder"], body: '<ellipse cx="32" cy="36" rx="11" ry="14"/><path d="M32 22v28M21 30H11M21 40H11M43 30h10M43 40h10M26 22l-4-8M38 22l4-8M24 48l-6 6M40 48l6 6"/>' },
  { id: "keyboard", tags: ["builder"], body: '<rect x="6" y="20" width="52" height="26" rx="4"/><path d="M14 29h2M22 29h2M30 29h2M38 29h2M46 29h2M14 37h2M46 37h2M22 37h20"/>' },
  { id: "branch", tags: ["builder"], body: '<circle cx="20" cy="14" r="5"/><circle cx="20" cy="50" r="5"/><circle cx="44" cy="24" r="5"/><path d="M20 19v26M44 29c0 10-12 10-22 18"/>' },
  { id: "wifi", tags: ["builder", "life"], body: `<path d="M10 26a32 32 0 0 1 44 0M17 34a22 22 0 0 1 30 0M24 42a12 12 0 0 1 16 0"/><circle cx="32" cy="50" r="2.5" ${F}/>` },
  { id: "battery-low", tags: ["builder", "life"], body: `<rect x="8" y="20" width="42" height="24" rx="4"/><path d="M54 28v8"/><rect x="13" y="25" width="8" height="14" rx="1" ${F}/>` },
  { id: "loading", tags: ["builder"], body: '<path d="M32 8v10M32 46v10M8 32h10M46 32h10M15 15l7 7M42 42l7 7M15 49l7-7M42 22l7-7"/>' },
  { id: "rocket", tags: ["builder"], body: '<path d="M32 6c10 8 14 20 10 34H22C18 26 22 14 32 6z"/><circle cx="32" cy="24" r="4"/><path d="M22 40l-8 8 2-12M42 40l8 8-2-12M28 46l4 10 4-10"/>' },
  { id: "lightbulb", tags: ["builder", "reflections"], body: '<path d="M24 42c0-6-8-10-8-20a16 16 0 0 1 32 0c0 10-8 14-8 20z"/><path d="M25 48h14M27 54h10"/>' },
  // focus / discipline
  { id: "timer", tags: ["discipline"], body: '<circle cx="32" cy="36" r="20"/><path d="M32 36V24M26 8h12M32 8v8M48 18l4-4"/>' },
  { id: "phone-off", tags: ["discipline"], body: '<rect x="20" y="8" width="24" height="48" rx="5"/><path d="M29 50h6M10 10l44 44"/>' },
  { id: "no-headphones", tags: ["discipline", "reflections"], body: '<path d="M12 40v-6a20 20 0 0 1 40 0v6"/><rect x="10" y="38" width="9" height="14" rx="3"/><rect x="45" y="38" width="9" height="14" rx="3"/><path d="M8 8l48 48"/>' },
  { id: "check", tags: ["discipline", "doodle"], body: '<path d="M12 34l13 13 27-30"/>' },
  { id: "checklist", tags: ["discipline"], body: '<rect x="12" y="8" width="40" height="48" rx="4"/><path d="M20 22l3 3 6-6M20 36l3 3 6-6M34 23h10M34 37h10M20 48h24"/>' },
  { id: "flame", tags: ["discipline"], body: '<path d="M32 56c-11 0-18-8-18-17 0-12 12-16 12-28 8 5 12 12 11 20 3-2 5-5 5-9 6 5 8 11 8 17 0 9-7 17-18 17z"/>' },
  { id: "target", tags: ["discipline"], body: `<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="13"/><circle cx="32" cy="32" r="4" ${F}/>` },
  { id: "calendar", tags: ["discipline", "glowup"], body: '<rect x="10" y="14" width="44" height="40" rx="4"/><path d="M10 26h44M22 8v10M42 8v10M20 36h4M30 36h4M40 36h4M20 45h4M30 45h4"/>' },
  { id: "bolt", tags: ["discipline", "builder"], body: '<path d="M36 6L14 36h16l-4 22 24-32H34z"/>' },
  { id: "summit", tags: ["discipline"], body: '<path d="M6 54l18-28 10 14 8-10 16 24z"/><path d="M24 26V10l12 5-12 5"/>' },
  { id: "hourglass", tags: ["discipline", "reflections"], body: '<path d="M18 8h28M18 56h28M20 8c0 14 24 14 24 24S20 42 20 56M44 8c0 14-24 14-24 24s24 10 24 24"/>' },
  { id: "dumbbell", tags: ["discipline", "glowup"], body: '<rect x="12" y="22" width="6" height="20" rx="2"/><rect x="46" y="22" width="6" height="20" rx="2"/><path d="M8 28v8M56 28v8M18 32h28"/>' },
  { id: "footsteps", tags: ["discipline", "glowup"], body: '<ellipse cx="22" cy="38" rx="6" ry="10"/><ellipse cx="42" cy="20" rx="6" ry="10"/><circle cx="22" cy="54" r="3"/><circle cx="42" cy="36" r="3"/>' },
  { id: "clock", tags: ["discipline", "life"], body: '<circle cx="32" cy="32" r="22"/><path d="M32 18v14l9 6"/>' },
  // glow-up
  { id: "sparkles", tags: ["glowup", "doodle"], body: '<path d="M26 8c2 12 6 16 18 18-12 2-16 6-18 18-2-12-6-16-18-18 12-2 16-6 18-18zM48 38c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9z"/>' },
  { id: "star", tags: ["glowup", "doodle"], body: '<path d="M32 8l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z"/>' },
  { id: "heart", tags: ["glowup", "life", "doodle"], body: '<path d="M32 54S8 40 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 16-24 30-24 30z"/>' },
  { id: "butterfly", tags: ["glowup"], body: '<path d="M32 20v30M32 24c-6-12-22-16-22-4 0 8 8 12 22 10M32 24c6-12 22-16 22-4 0 8-8 12-22 10M32 32c-8 2-16 8-12 14s10 0 12-6M32 32c8 2 16 8 12 14s-10 0-12-6M28 14l4 6 4-6"/>' },
  { id: "mirror", tags: ["glowup"], body: '<ellipse cx="32" cy="26" rx="16" ry="20"/><path d="M32 46v12M24 58h16M24 18c2-4 5-6 9-6"/>' },
  { id: "water", tags: ["glowup", "life"], body: '<path d="M32 8C22 24 16 32 16 40a16 16 0 0 0 32 0c0-8-6-16-16-32z"/><path d="M24 42a8 8 0 0 0 8 8"/>' },
  { id: "lipstick", tags: ["glowup"], body: '<rect x="22" y="34" width="20" height="22" rx="2"/><path d="M25 34V22l14-8v20"/>' },
  { id: "flower", tags: ["glowup", "life"], body: `<circle cx="32" cy="16" r="7"/><circle cx="42" cy="26" r="7"/><circle cx="22" cy="26" r="7"/><circle cx="26" cy="37" r="7"/><circle cx="38" cy="37" r="7"/><circle cx="32" cy="28" r="4" ${F}/><path d="M32 44v14"/>` },
  { id: "bow", tags: ["glowup"], body: '<path d="M32 30L12 18v24zM32 30l20-12v24zM28 34l-6 20M36 34l6 20"/><circle cx="32" cy="30" r="4"/>' },
  { id: "crown", tags: ["glowup"], body: '<path d="M10 46l4-26 12 12 6-16 6 16 12-12 4 26zM10 52h44"/>' },
  { id: "smile", tags: ["glowup", "life"], body: `<circle cx="32" cy="32" r="22"/><path d="M22 38c5 7 15 7 20 0"/><circle cx="25" cy="26" r="2" ${F}/><circle cx="39" cy="26" r="2" ${F}/>` },
  { id: "rainbow", tags: ["glowup", "doodle"], body: '<path d="M8 46a24 24 0 0 1 48 0M16 46a16 16 0 0 1 32 0M24 46a8 8 0 0 1 16 0"/>' },
  // reflections / everyday life
  { id: "tea", tags: ["reflections", "life"], body: '<path d="M12 26h32v12a14 14 0 0 1-14 14h-4A14 14 0 0 1 12 38z"/><path d="M44 30h4a6 6 0 0 1 0 12h-5M22 8c-3 4 3 6 0 10M32 8c-3 4 3 6 0 10"/>' },
  { id: "coffee", tags: ["reflections", "builder", "life"], body: '<path d="M18 18h28l-4 38H22zM16 12h32v6H16zM20 32h24"/>' },
  { id: "sun", tags: ["reflections", "life"], body: '<circle cx="32" cy="32" r="10"/><path d="M32 6v8M32 50v8M6 32h8M50 32h8M14 14l6 6M44 44l6 6M14 50l6-6M44 20l6-6"/>' },
  { id: "moon", tags: ["reflections", "life"], body: '<path d="M44 44A20 20 0 0 1 26 12a20 20 0 1 0 22 30z"/>' },
  { id: "cloud", tags: ["reflections", "life"], body: '<path d="M18 46h30a10 10 0 0 0 0-20 14 14 0 0 0-27-2 11 11 0 0 0-3 22z"/>' },
  { id: "journal", tags: ["reflections", "discipline"], body: '<rect x="14" y="8" width="36" height="48" rx="3"/><path d="M22 8v48M28 20h14M28 28h14M28 36h10"/>' },
  { id: "pen", tags: ["reflections", "doodle"], body: '<path d="M44 10l10 10-28 28-13 3 3-13zM38 16l10 10"/>' },
  { id: "plant", tags: ["reflections", "life"], body: '<path d="M20 40h24l-3 16H23zM32 40V22M32 30c-8 0-12-6-12-12 8 0 12 6 12 12zM32 24c0-8 6-12 12-12 0 8-6 12-12 12z"/>' },
  { id: "home", tags: ["reflections", "life"], body: '<path d="M10 30L32 12l22 18M16 26v28h32V26M27 54V40h10v14"/>' },
  { id: "leaf", tags: ["reflections", "life"], body: '<path d="M12 52C12 28 28 12 52 12c0 24-16 40-40 40zM12 52l24-24"/>' },
  { id: "speech", tags: ["reflections", "doodle"], body: '<path d="M10 14h44v28H30l-12 10v-10h-8z"/>' },
  { id: "thought", tags: ["reflections"], body: '<path d="M20 38a12 12 0 0 1 2-22 14 14 0 0 1 24 2 10 10 0 0 1 0 20z"/><circle cx="16" cy="48" r="4"/><circle cx="9" cy="56" r="2"/>' },
  { id: "question", tags: ["reflections", "doodle"], body: `<path d="M22 22a10 10 0 1 1 14 9c-3 1-4 4-4 7v3"/><circle cx="32" cy="50" r="2.5" ${F}/>` },
  { id: "book", tags: ["reflections", "builder"], body: '<path d="M8 14c8-2 17 0 24 6 7-6 16-8 24-6v36c-8-2-17 0-24 6-7-6-16-8-24-6zM32 20v36"/>' },
  { id: "bookmark", tags: ["doodle", "life"], body: '<path d="M18 8h28v48L32 46 18 56z"/>' },
  // doodles
  { id: "arrow-curve", tags: ["doodle"], body: '<path d="M10 46c10-24 30-30 44-24M54 22l-10-6M54 22l-6 10"/>' },
  { id: "arrow", tags: ["doodle"], body: '<path d="M8 32h46M42 20l12 12-12 12"/>' },
  { id: "circle-scribble", tags: ["doodle"], body: '<path d="M50 20C40 8 14 10 10 28s14 28 30 24 18-20 8-30c-6-6-18-6-24-2"/>' },
  { id: "squiggle", tags: ["doodle"], body: '<path d="M6 36c6-8 10-8 14 0s8 8 12 0 8-8 12 0 8 8 14 0"/>' },
  { id: "burst", tags: ["doodle"], body: '<path d="M32 8v48M12 20l40 24M12 44l40-24"/>' },
  { id: "tape", tags: ["doodle"], body: '<path d="M6 22h52l-3 5 3 5-3 5 3 5H6l3-5-3-5 3-5-3-5z" fill="C" fill-opacity="0.35"/>' },
  { id: "sticky-note", tags: ["doodle", "reflections"], body: '<path d="M12 10h40v32L38 56H12z" fill="C" fill-opacity="0.25"/><path d="M52 42H38v14"/>' },
  { id: "exclaim", tags: ["doodle"], body: `<path d="M32 10v30"/><circle cx="32" cy="52" r="3" ${F}/>` },
  { id: "dots", tags: ["doodle"], body: `<circle cx="16" cy="32" r="4" ${F}/><circle cx="32" cy="32" r="4" ${F}/><circle cx="48" cy="32" r="4" ${F}/>` },
  { id: "paperclip", tags: ["doodle", "builder"], body: '<path d="M40 20L22 38a6 6 0 0 0 9 9l20-20a11 11 0 0 0-15-15L14 34a16 16 0 0 0 22 22l16-16"/>' },
  { id: "pin", tags: ["doodle"], body: '<circle cx="32" cy="22" r="12"/><path d="M32 34v22"/>' },
  { id: "frame-corners", tags: ["doodle"], body: '<path d="M8 22V8h14M42 8h14v14M56 42v14H42M22 56H8V42"/>' },
];

export const TEXT_STICKERS = [
  "jujur",
  "lowkey",
  "real talk",
  "pelan-pelan",
  "lock in",
  "soft reset",
  "honest moment",
  "baby steps",
  "progress > perfect",
  "notes to self",
  "plot twist",
  "update:",
  "pov",
  "it's okay",
  "small win",
  "today i learned",
  "brb focusing",
  "still learning",
  "one step",
  "save this",
  "u got this",
  "capek tapi lanjut",
  "no filter",
  "self check",
];

export const EMOJI = [
  "✨", "🌱", "☕", "🍵", "📓", "✍️", "💻", "⌨️", "🖥️", "🐛", "🔥", "🎯", "⏳", "⏰", "📵", "🎧", "🧠", "💭",
  "💬", "🌙", "☀️", "🌤️", "🌧️", "🌸", "🌷", "🦋", "🪞", "💄", "💅", "🧴", "💧", "🏃‍♀️", "🚶‍♀️", "🧘‍♀️", "💪", "📚",
  "📖", "🗒️", "📌", "📎", "✅", "☑️", "❤️", "🤍", "💜", "💚", "🧡", "⭐", "🌟", "💫", "🙏", "🫶", "🥹", "😭",
  "😮‍💨", "🫠", "😌", "👀", "🍞", "🍳", "🥗", "🍜", "🧋", "🎮", "🎨", "📷", "🎬", "🗓️", "🏠", "🛏️", "🪴", "🕯️",
  "🎀", "🌈", "⚡", "🚀", "🧩", "🔑", "💡", "📈", "🫧", "🍓", "🍋", "🌊", "🌻", "🍂", "❄️", "📱", "🔋", "💤",
  "🧸", "🎒", "🖊️", "📝", "🌿", "🍃", "🌼", "🥛", "🍪", "🫖",
];

export interface LibrarySticker {
  ref: string;
  label: string;
  tags: Tag[];
}

export const LIBRARY: LibrarySticker[] = [
  ...ICONS.map((i) => ({ ref: `svg:${i.id}`, label: i.id.replace(/-/g, " "), tags: i.tags })),
  ...TEXT_STICKERS.map((t) => ({ ref: `text:${t}`, label: t, tags: ["doodle" as Tag] })),
  ...EMOJI.map((e) => ({ ref: `emoji:${e}`, label: e, tags: ["life" as Tag] })),
];

/** The ids the AI may choose from (it can also use any emoji). */
export const AI_STICKER_REFS = [...ICONS.map((i) => `svg:${i.id}`), ...TEXT_STICKERS.map((t) => `text:${t}`)];

export function isKnownRef(ref: string): boolean {
  if (ref.startsWith("emoji:")) return ref.length > 6 && ref.length <= 20;
  if (ref.startsWith("text:")) return ref.length > 5 && ref.length <= 40;
  return ICONS.some((i) => `svg:${i.id}` === ref);
}

/** Stickers tagged for a series, for the "Related" tab. */
export function relatedFor(series: SeriesId | undefined): string[] {
  return ICONS.filter((i) => !series || i.tags.includes(series)).map((i) => `svg:${i.id}`);
}

function escapeXml(s: string): string {
  return s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/**
 * SVG markup + intrinsic size for an svg or text sticker (emoji are drawn as text instead).
 * The same markup is used on slides (as an <img>) and drawn onto the video canvas.
 */
export function stickerSvg(ref: string, color: string): { svg: string; w: number; h: number } | null {
  if (ref.startsWith("svg:")) {
    const icon = ICONS.find((i) => i.id === ref.slice(4));
    if (!icon) return null;
    const body = icon.body.replace(/"C"/g, `"${color}"`);
    return {
      w: 64,
      h: 64,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`,
    };
  }
  if (ref.startsWith("text:")) {
    const text = ref.slice(5);
    const fs = 40;
    const w = Math.round(text.length * fs * 0.6 + 56);
    const h = 76;
    const dark = color === "#0D0D0F";
    const fg = dark ? "#F4F4F0" : "#0D0D0F";
    return {
      w,
      h,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="16" fill="${color}"/><text x="${w / 2}" y="${h / 2 + fs * 0.35}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fs}" fill="${fg}">${escapeXml(text)}</text></svg>`,
    };
  }
  return null;
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Where auto-placed stickers go (x/y in % of the frame), away from the text:
 * - cover: text in the middle, so use the corners
 * - top-text: step slides with the title at the top, so use the lower half
 * - video: Reels covers the bottom and the right edge with its own UI, so stay in the upper/middle safe zone
 */
export type StickerZone = "cover" | "top-text" | "video";
const SPOTS: Record<StickerZone, { x: number; y: number }[]> = {
  cover: [
    { x: 84, y: 12 },
    { x: 13, y: 13 },
    { x: 86, y: 84 },
    { x: 14, y: 86 },
    { x: 88, y: 48 },
    { x: 12, y: 52 },
  ],
  "top-text": [
    { x: 84, y: 62 },
    { x: 16, y: 72 },
    { x: 86, y: 84 },
    { x: 50, y: 78 },
    { x: 14, y: 58 },
  ],
  video: [
    { x: 80, y: 12 },
    { x: 20, y: 12 },
    { x: 74, y: 62 },
    { x: 26, y: 64 },
    { x: 50, y: 72 },
  ],
};

const STICKER_COLORS = ["#A99BD4", "#9CB59A", "#C9826B", "#E8C872"];

/** Turns AI-picked refs into placed stickers at tidy spots, with a little tilt. */
export function autoPlace(refs: string[], seed = 0, max = 6, zone: StickerZone = "cover"): PlacedSticker[] {
  const spots = SPOTS[zone];
  return refs
    .filter(isKnownRef)
    .slice(0, max)
    .map((ref, i) => {
      const spot = spots[(i + seed) % spots.length];
      const text = ref.startsWith("text:");
      return {
        id: `${seed}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        ref,
        x: spot.x,
        y: spot.y,
        size: text ? 260 : ref.startsWith("emoji:") ? 120 : 140,
        rotate: (((i + seed) * 37) % 25) - 12,
        color: STICKER_COLORS[(i + seed) % STICKER_COLORS.length],
      };
    });
}
