/**
 * Keeps generated content free of the inspiration creators: no names, handles or brands,
 * and no lines copied from their real posts. This list is only ever used to CHECK output;
 * it is never sent to the AI.
 */

const MENTIONS: RegExp[] = [
  /@[a-z0-9._]{2,}/gi, // any @handle
  /\banatta(\.ha)?\b/gi,
  /\bgazi(sj| ?jarin)?\b/gi,
  /\b(alicia ?eva9?|eva ?alicia)\b/gi,
  /\bfridericiana\b/gi,
  /\bmaiimi\b/gi,
  /\bthe grey area\b/gi,
  /#?\b(marie)?jadi ?centil\b/gi,
  /#?\bmarieexplore\b/gi,
  /#?\bevaclassroom\b/gi,
  /\bnine theory\b/gi,
  /\bsiap kapten\b/gi,
];

/** Real lines from the creator studies. Matched on any 5-word run (or the whole line when shorter). */
const REAL_LINES = [
  "this is how I fall in love with life again",
  "I wish I didn't have to do dishes or fold the laundry",
  "I like being alone not in a lonely way",
  "Document my life spoiler it's nothing special",
  "you don't need an interesting life to make videos but you do need to be interested in the life you have",
  "Honestly I don't like school anymore but I like pretending that I do",
  "one day you will surprise yourself",
  "I've started to like mine",
  "teaching my nervous system",
  "POV you made meetings slightly less unbearable",
  "one in a gazillion",
  "life as a techie",
  "pov kamu coba fokus selama 90 hari",
  "tutorial niat gak musiman",
  "pasti kamu ke toilet bawa hp",
  "7-day challenge buat rapiin hidup kamu",
  "kamu gak pede yaiyalah",
  "semangat is a feeling",
  "snoozing is denial",
  "aku pernah cuma jalan kaki 5 menit tiap hari",
  "see you in the next class",
  "you know where to find me",
  "gak mungkin bisa berubah kurang dari 3 bulan",
  "mau mulai hari ini detik ini juga bisa",
  "orang yang sama tahun yang sama baju yang sama",
  "bodo amat deh sama penampilan yang penting kan nyaman",
  "mau berubah sih tapi udah telat",
  "i like the color blue",
  "ooh i like blue too",
  "guys i think the spark is coming back",
  "I am my own ceiling",
  "could ego be holding you back",
  "fun roasting myself",
  // from the method guide
  "what are the odds of you dying",
  "do you like the person you're becoming",
  "your story can be the realest thing you've ever told",
  "it won't matter if nobody makes it past the first two seconds",
  "document life not as content",
  "be friends of your own thoughts",
];

const WINDOW = 5;

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

const LONG = new Set<string>();
const SHORT: string[][] = [];
for (const line of REAL_LINES) {
  const t = tokens(line);
  if (t.length < WINDOW) SHORT.push(t);
  else for (let i = 0; i + WINDOW <= t.length; i++) LONG.add(t.slice(i, i + WINDOW).join(" "));
}

function containsSeq(hay: string[], needle: string[]): boolean {
  outer: for (let i = 0; i + needle.length <= hay.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

function copiedRun(text: string): string | null {
  const t = tokens(text);
  for (let i = 0; i + WINDOW <= t.length; i++) {
    const w = t.slice(i, i + WINDOW).join(" ");
    if (LONG.has(w)) return w;
  }
  for (const s of SHORT) if (containsSeq(t, s)) return s.join(" ");
  return null;
}

function mention(text: string): string | null {
  for (const re of MENTIONS) {
    re.lastIndex = 0;
    const m = re.exec(text);
    if (m) return m[0];
  }
  return null;
}

export interface Violation {
  path: string;
  kind: "mention" | "copy";
  match: string;
}

export function checkText(text: string): Omit<Violation, "path"> | null {
  const m = mention(text);
  if (m) return { kind: "mention", match: m };
  const c = copiedRun(text);
  if (c) return { kind: "copy", match: c };
  return null;
}

/** Every string anywhere inside `value` that names a creator or copies their lines. */
export function findViolations(value: unknown, path = ""): Violation[] {
  if (typeof value === "string") {
    const v = checkText(value);
    return v ? [{ path, ...v }] : [];
  }
  if (Array.isArray(value)) return value.flatMap((x, i) => findViolations(x, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, x]) => findViolations(x, path ? `${path}.${k}` : k));
  }
  return [];
}

/** Removes mentions, then drops any sentence that still names a creator or copies a line. */
export function scrubText(text: string): string {
  let out = text;
  for (const re of MENTIONS) out = out.replace(re, "");
  const sentences = out.match(/[^.!?\n]+[.!?]*\s*|\n/g) ?? [out];
  return sentences
    .filter((s) => !checkText(s))
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function scrub<T>(value: T): T {
  if (typeof value === "string") return scrubText(value) as T;
  if (Array.isArray(value)) return value.map(scrub) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, scrub(x)])) as T;
  }
  return value;
}
