import type { SeriesId, Settings, StyleCard } from "./types";

export const SERIES: { id: SeriesId; name: string; inspiredBy: string; label: "Day X" | "#N" }[] = [
  { id: "reflections", name: "Self-as-Niche Reflections", inspiredBy: "@anatta.ha", label: "#N" },
  { id: "builder", name: "Tech & Builder Logs", inspiredBy: "@gazisj", label: "#N" },
  { id: "discipline", name: "Discipline & Focus Sprints", inspiredBy: "@aliciaeva9", label: "Day X" },
  { id: "glowup", name: "Intentional Glow-Up Notes", inspiredBy: "@fridericiana", label: "Day X" },
];

export function seriesName(id: SeriesId): string {
  return SERIES.find((s) => s.id === id)?.name ?? id;
}

export const DEFAULT_STYLE_CARDS: Record<SeriesId, StyleCard> = {
  reflections: {
    hookShape: "Soft, first-person confession or premise over a close everyday shot. Never a loud promise.",
    storyBeats:
      'Small personal premise → chronological chain of tiny rituals ("First… / Then… / Afterward…" or timestamps) → vulnerable admission or reframe that gives the ordinary moment meaning → soft landing.',
    ending: "Reflective line, a still shot (tea, food, street) or a wave. Low-key.",
    pacing: "Calm, slow, unhurried. Soft voice, gentle cuts.",
    honesty:
      "Keep the failed version in. Show the mess (chores, skin days, loneliness, not loving school). Find meaning without turning it into a productivity win. An ordinary life is enough when you're curious about it.",
    visual: "Warm natural light, cozy home or cafe, close-ups of hands making things, handwritten-style text, timestamps.",
    exampleHooks:
      "[soft first-person wish about a boring chore] · [quiet confession about liking something people pity] · [one-line identity question to yourself] · [premise that undersells your day, then a twist]",
  },
  builder: {
    hookShape: 'On-screen "POV:" + an absurd but relatable premise, then an immediate cut to the desk or the object. Promise a build, not a tutorial.',
    storyBeats:
      'Absurd premise → the problem in plain words (often a joke about school, work or deadlines) → plan or sketch → code or assemble (screen recordings, desk shots) → friction: it breaks, or "I\'ve never used this before" → payoff demo with a self-deprecating reaction.',
    ending: "The working demo, a joke, a part-2 tease, or a reflective lesson for learning posts.",
    pacing: "Fast cuts over a deadpan voiceover for builds. Calm and reflective for learning/career posts.",
    honesty:
      "Show inexperience and bugs on camera. Undercut the glamour (burnout, boring parts). Builds can be impractical on purpose: curiosity, not a productivity funnel.",
    visual: "Night desk setup, ambient light, screen recordings, hands on keyboard, white on-screen text, timestamps.",
    exampleHooks:
      '[POV: + an absurd fix for a small daily annoyance] · [build a (thing) with me in (unlikely place / constraint)] · [spend X hours with me as a (role) + twist]',
  },
  discipline: {
    hookShape: 'On-screen text first, usually "pov:" or a "kamu…" / "lo…" callout naming a relatable bad habit.',
    storyBeats:
      "Callout → reframe the habit in one blunt line → ONE concrete rule or a small numbered system → proof from your own routine in B-roll → pledge-style ending.",
    ending: "A black-screen payoff line (a mantra or a number), turned into a closing question.",
    pacing: "Fast and energetic. Fast-cut montages. Big bold text.",
    honesty:
      "Only teach what you have personally done, including past failures (snoozing, quitting after 3 days). Use specific small numbers (10-minute walk, 5-minute start, 90 days) instead of vague motivation.",
    visual: "Big bold on-screen text, numbered tips, walking or desk B-roll.",
    exampleHooks:
      "[pov: you try (one habit) for (N) days] · [ALL-CAPS callout of a tiny bad habit everyone does] · [N-DAY challenge to fix (one small thing)] · [question naming an insecurity + blunt one-word answer]",
  },
  glowup: {
    hookShape:
      'Open on the "before" with on-screen text stating the old mindset, then hard cut to the "after". Same person, same year, same outfit.',
    storyBeats:
      "Before (survival mode, not caring) → contrast on Day X → proof list of small habits → reframe (more confident, more at home in yourself) → invite people to follow along.",
    ending: "A follow-along invite or a reflective affirmation, ending on a community question.",
    pacing: "Fast before/after cuts, upbeat, but self-deprecating, not hype.",
    honesty:
      "Admit ongoing failures (still up late, stress eating). Self-roast. Use specific checkable details (Day X, step counts, times).",
    visual: "Soft, bright palette, selfie-style handheld, bilingual on-screen text, day-count labels.",
    exampleHooks:
      "[the doubt you had (\"can't change that fast\") → one-word answer] · [same person / same year / same outfit, but…] · [old excuse in your own words, then the cut] · [\"want to change, but it's too late\" type thought, then proof]",
  },
};

export const DEFAULT_SETTINGS: Settings = {
  tone: "indo-english",
  pronoun: "gue",
  myVoice: "",
  handle: "yourname",
  styleCards: DEFAULT_STYLE_CARDS,
  seriesStart: {},
};
