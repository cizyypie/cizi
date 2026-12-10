import { SERIES, seriesName } from "./series";
import type { Hook, Meaning, Seed, SeriesId, Settings, StyleCard } from "./types";

const TONE_RULES: Record<Settings["tone"], string> = {
  "indo-english":
    "Write in natural Jakarta Gen-Z Indo-English code-switching: casual Bahasa Indonesia and English mixed effortlessly, the way people really talk day to day. Examples of the feel: \"Jujur, kemarin gue baru sadar...\", \"Lowkey capek tapi ternyata...\", \"Pelan-pelan belajar buat lock in...\". Switch languages mid-sentence when it feels natural; don't alternate mechanically.",
  "full-english":
    "Write in casual, honest, spoken English. Gen-Z natural, not slang-heavy. Short sentences.",
  "casual-indo":
    "Write in casual Jakarta Bahasa Indonesia. Use English only for words people really say in English (deadline, overthinking, lock in, coding).",
};

const PRONOUN_RULES: Record<Settings["pronoun"], string> = {
  gue: 'For Indonesian parts, refer to yourself as "gue" and to the viewer as "lo".',
  aku: 'For Indonesian parts, refer to yourself as "aku" and to the viewer as "kamu".',
};

export function systemPrompt(s: Settings): string {
  const voice = s.myVoice.trim()
    ? `\n\nTHE CREATOR'S OWN VOICE. Match this person's word choice, rhythm and humor. These are things they really wrote:\n"""\n${s.myVoice.trim()}\n"""`
    : "";
  return `You help one person, an Indonesian Gen-Z university student and beginner creator, turn their real life into honest short-form content. They are learning tech/programming, practicing focus and less doomscrolling, and documenting an intentional glow-up.

THE RULE: "Document life, NOT as content." The creator is the niche. No fake viral personas. They post 3 times a week, not daily.

THEIR METHOD:
1. Be friends with your own thoughts: morning pages, no music, no podcasts.
2. Find meaning: it doesn't need to be big. A little happiness or something just learned is worth sharing because it might help someone. It's a chance to be a blessing for others.
3. Hook strategically, tell honestly: even the realest story fails if nobody gets past the first two seconds, so the hook matters, and the story stays true.

LANGUAGE: ${TONE_RULES[s.tone]} ${s.tone === "full-english" ? "" : PRONOUN_RULES[s.pronoun]}

NEVER:
- Stiff or corporate Indonesian ("Anda", "mari kita", "simak", "yuk simak", formal grammar).
- "Guru" marketing clichés ("rahasia sukses", "ubah hidupmu", "game changer", "level up hidup lo dalam 7 hari", "kamu wajib tahu").
- Hashtags or emoji spam.
- Inventing events, people, numbers or feelings that aren't in what the creator wrote. Stay true to their real moment; you may only add what's clearly implied.
- Mentioning, naming, tagging or quoting any other creator, influencer or brand. No @handles at all.
- Reusing other people's lines. Style notes describe structure and rhythm only; every word must be the creator's own.${voice}`;
}

function styleBlock(id: SeriesId, c: StyleCard): string {
  return `${seriesName(id)}
- Hook shape: ${c.hookShape}
- Story beats: ${c.storyBeats}
- Ending: ${c.ending}
- Pacing: ${c.pacing}
- Honesty moves: ${c.honesty}
- Visual: ${c.visual}
- Hook patterns (fill with the creator's own moment): ${c.exampleHooks}`;
}

const SEED_KINDS = ["tiny-happiness", "just-learned", "honest-struggle", "other"];

export function seedsPrompt(journal: string) {
  return {
    prompt: `Here are today's morning pages. They are messy on purpose.

"""
${journal}
"""

Find 3 to 5 small, real moments in them that could become a post: a tiny happiness, something just learned, an honest struggle, or another quiet moment worth sharing. Prefer subtle and specific over big and generic. Do NOT turn them into topics ("5 tips for focus"); keep them as moments.

For each seed:
- title: a short name for the moment, under 8 words, in the creator's language style
- quote: the creator's own words from the pages that hold this moment (copy, max 2 sentences)
- kind: one of ${SEED_KINDS.join(", ")}
- why: one line on why someone else might care`,
    schema: {
      type: "object",
      properties: {
        seeds: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              quote: { type: "string" },
              kind: { type: "string", enum: SEED_KINDS },
              why: { type: "string" },
            },
            required: ["title", "quote", "kind", "why"],
          },
        },
      },
      required: ["seeds"],
    },
  };
}

const HOOK_TYPES = ["deep-question", "relatable-callout", "honest-confession"];

export function meaningPrompt(seed: Seed, s: Settings, series?: SeriesId) {
  const seriesIds = SERIES.map((x) => x.id);
  const choose = series
    ? `Use the series "${seriesName(series)}" (id: ${series}).`
    : `Pick the ONE series (by id) this moment fits best: ${SERIES.map((x) => `${x.id} = ${x.name}`).join("; ")}.`;
  const styles = (series ? [series] : seriesIds).map((id) => styleBlock(id, s.styleCards[id])).join("\n\n");
  return {
    prompt: `The seed (a real moment from the creator's morning pages):
- ${seed.title}
- In their words: "${seed.quote}"

${choose}

Series style notes:
${styles}

Then:
1. helpsSomeone: in 1–2 lines, how sharing this small moment could help or bless someone else. Concrete, not preachy.
2. hooks: exactly 3 hooks, one of each type, in this order, each written in the chosen series' hook shape and rhythm:
   - deep-question: a deep or existential question (about time, mortality, or who you're becoming), written fresh for this moment
   - relatable-callout: a relatable callout or curiosity question that makes the viewer feel seen
   - honest-confession: an honest confession in first person
   Every hook must be readable in 2 seconds: max 12 words.`,
    schema: {
      type: "object",
      properties: {
        series: { type: "string", enum: seriesIds },
        helpsSomeone: { type: "string" },
        hooks: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          items: {
            type: "object",
            properties: { type: { type: "string", enum: HOOK_TYPES }, text: { type: "string" } },
            required: ["type", "text"],
          },
        },
      },
      required: ["series", "helpsSomeone", "hooks"],
    },
  };
}

export function brollPrompt(args: { seed: Seed; meaning: Meaning; hook: Hook; label: string; settings: Settings }) {
  const { seed, meaning, hook, label, settings } = args;
  return {
    prompt: `Make a LOW-ENERGY, ZERO-FACE B-roll Reel. The creator films only desk or bedroom shots (typing code, journal pages, morning drink, hands, screen); their face never appears.

The seed: ${seed.title}
In their words: "${seed.quote}"
Why it helps someone: ${meaning.helpsSomeone}
Chosen hook (${hook.type}): "${hook.text}"
Series label: ${label}

Series style notes:
${styleBlock(meaning.series, settings.styleCards[meaning.series])}

Write:
- story: the honest mini-story told after the hook. First person, unfiltered, a little vulnerable, following the series' story beats. 4–7 short sentences. Only what really happened in the seed.
- closingQuestion: one natural closing question the viewer would want to answer, share or save. No "comment KEYWORD", no "follow for more".
- shots: exactly 3 clips, in order. Each "clip" says what's in frame and how to film it in one line (e.g. "Close-up: hands typing in VS Code, dark room, screen glow"). Optional "onScreen": short text over that clip.
- onScreenText: the exact text on screen in the first 2 seconds. Start with "${label}" then the hook, adapted to fit on screen.
- voiceover: the voiceover / caption, 40–70 words, matching the story.`,
    schema: {
      type: "object",
      properties: {
        story: { type: "string" },
        closingQuestion: { type: "string" },
        shots: {
          type: "array",
          minItems: 3,
          maxItems: 3,
          items: {
            type: "object",
            properties: { clip: { type: "string" }, onScreen: { type: "string" } },
            required: ["clip"],
          },
        },
        onScreenText: { type: "string" },
        voiceover: { type: "string" },
      },
      required: ["story", "closingQuestion", "shots", "onScreenText", "voiceover"],
    },
  };
}

// ── Studios ──────────────────────────────────────────────────────────────────

interface MakeArgs {
  seed: Seed;
  meaning: Meaning;
  hook: Hook;
  label: string;
  settings: Settings;
}

function context({ seed, meaning, hook, label, settings }: MakeArgs): string {
  return `The seed: ${seed.title}
In their words: "${seed.quote}"
Why it helps someone: ${meaning.helpsSomeone}
Chosen hook (${hook.type}): "${hook.text}"
Series label: ${label}

Series style notes:
${styleBlock(meaning.series, settings.styleCards[meaning.series])}`;
}

const STICKER_RULE = (ids: string[]) =>
  `Stickers: pick ones that relate to what the slide or line is about, from these ids: ${ids.join(", ")}. You may also use any emoji as "emoji:<the emoji>". Use text stickers ("text:...") sparingly.`;

export function reelPrompt(args: MakeArgs) {
  return {
    prompt: `Plan a HIGH-ENERGY TALKING-HEAD Reel (the creator speaks to camera). Script and filming plan only.

${context(args)}

Write:
- durationSec: 20–45.
- spokenHook: the first sentence said out loud in the first 2 seconds, built from the chosen hook.
- onScreenHook: the text on screen in the first 2 seconds. Start with "${args.label}".
- beats: 5–8 beats in order. Each has "time" (e.g. "0–2s"), "say" (the exact words, spoken and natural), "action" (pacing, gesture, cut or camera note) and optional "onScreen" (short text). Follow the series' story beats. Only what really happened in the seed.
- plan: setting, camera (framing, phone position), light, props (list), bRoll (2–4 inserts to cut to), tips (2–3 practical tips for filming this solo, quickly).
- caption: 2–4 short lines for the post.
- closingQuestion: one natural question viewers want to answer, share or save. No "comment KEYWORD".`,
    schema: {
      type: "object",
      properties: {
        durationSec: { type: "integer" },
        spokenHook: { type: "string" },
        onScreenHook: { type: "string" },
        beats: {
          type: "array",
          minItems: 5,
          maxItems: 8,
          items: {
            type: "object",
            properties: { time: { type: "string" }, say: { type: "string" }, action: { type: "string" }, onScreen: { type: "string" } },
            required: ["time", "say", "action"],
          },
        },
        plan: {
          type: "object",
          properties: {
            setting: { type: "string" },
            camera: { type: "string" },
            light: { type: "string" },
            props: { type: "array", items: { type: "string" } },
            bRoll: { type: "array", items: { type: "string" } },
            tips: { type: "array", items: { type: "string" } },
          },
          required: ["setting", "camera", "light", "props", "bRoll", "tips"],
        },
        caption: { type: "string" },
        closingQuestion: { type: "string" },
      },
      required: ["durationSec", "spokenHook", "onScreenHook", "beats", "plan", "caption", "closingQuestion"],
    },
  };
}

export function longFormPrompt(args: MakeArgs & { reel: { spokenHook: string; beats: { say: string }[] } }) {
  return {
    prompt: `Expand this short talking-head Reel into a 3–5 minute long-form video outline.

${context(args)}

The short version said:
${args.reel.spokenHook}
${args.reel.beats.map((b) => `- ${b.say}`).join("\n")}

Write:
- title: a plain, honest video title (no clickbait clichés).
- minutes: total length, 3–5.
- intro: the first 20 seconds, spoken, starting from the hook.
- sections: 3–5 sections, each with heading, minutes, points (3–5 talking points in the creator's voice) and optional bRoll idea.
- outro: a calm, honest ending (spoken).
- closingQuestion: one natural question for the comments.
Stay with what really happened in the seed; go deeper, don't invent new events.`,
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        minutes: { type: "number" },
        intro: { type: "string" },
        sections: {
          type: "array",
          minItems: 3,
          maxItems: 5,
          items: {
            type: "object",
            properties: {
              heading: { type: "string" },
              minutes: { type: "number" },
              points: { type: "array", items: { type: "string" } },
              bRoll: { type: "string" },
            },
            required: ["heading", "minutes", "points"],
          },
        },
        outro: { type: "string" },
        closingQuestion: { type: "string" },
      },
      required: ["title", "minutes", "intro", "sections", "outro", "closingQuestion"],
    },
  };
}

export interface CarouselAi {
  slides: { kind: "cover" | "step" | "takeaway" | "question"; title: string; body: string; stickers: string[] }[];
  caption: string;
  closingQuestion: string;
  related: string[];
}

export function carouselPrompt(args: MakeArgs, stickerIds: string[]) {
  return {
    prompt: `Make a MEDIUM-ENERGY Instagram carousel (dark, minimal, scannable).

${context(args)}

Write 5–7 slides:
1. kind "cover": title = the hook, adapted to read in 2 seconds (max 12 words), starting with "${args.label}". body = a tiny subtitle or "" (max 8 words).
2. 3–5 slides of kind "step": a concrete breakdown of what really happened or what the creator actually did (like a small step-by-step). title max 8 words, body max 30 words, in the creator's voice.
3. kind "takeaway": the honest takeaway. title max 8 words, body max 30 words. Not preachy.
4. Optional last slide kind "question": the closing question as title, body "".
For every slide, stickers: 2–4 ids that relate to that slide's content.
Also: caption (2–4 short lines), closingQuestion (natural, makes people share or save; no "comment KEYWORD"), related: 12–20 more sticker ids related to the whole post.

${STICKER_RULE(stickerIds)}`,
    schema: {
      type: "object",
      properties: {
        slides: {
          type: "array",
          minItems: 5,
          maxItems: 7,
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["cover", "step", "takeaway", "question"] },
              title: { type: "string" },
              body: { type: "string" },
              stickers: { type: "array", items: { type: "string" } },
            },
            required: ["kind", "title", "body", "stickers"],
          },
        },
        caption: { type: "string" },
        closingQuestion: { type: "string" },
        related: { type: "array", items: { type: "string" } },
      },
      required: ["slides", "caption", "closingQuestion", "related"],
    },
  };
}

export interface ShortAi {
  style: "quote" | "beats";
  lines: string[];
  durationSec: number;
  stickers: string[];
  caption: string;
  closingQuestion: string;
  related: string[];
}

export function shortPrompt(args: MakeArgs, stickerIds: string[]) {
  return {
    prompt: `Make a REALLY SHORT silent text video (4–10 seconds) for Reels: just words on screen over a calm background. Music is added later in the app.

${context(args)}

Choose a style:
- "quote": one honest line (max 14 words) that stands on its own, like a thought from the morning pages.
- "beats": 2–4 very short lines that appear one after another (max 8 words each), first line = the hook.
Write the lines in the creator's voice. The first thing on screen must stop the scroll in 2 seconds.
Also: durationSec (4–10; about 2 seconds per line), stickers (1–3 related ids), caption (1–3 short lines), closingQuestion (natural; no "comment KEYWORD"), related: 10–16 more related sticker ids.

${STICKER_RULE(stickerIds)}`,
    schema: {
      type: "object",
      properties: {
        style: { type: "string", enum: ["quote", "beats"] },
        lines: { type: "array", minItems: 1, maxItems: 4, items: { type: "string" } },
        durationSec: { type: "integer" },
        stickers: { type: "array", items: { type: "string" } },
        caption: { type: "string" },
        closingQuestion: { type: "string" },
        related: { type: "array", items: { type: "string" } },
      },
      required: ["style", "lines", "durationSec", "stickers", "caption", "closingQuestion", "related"],
    },
  };
}
