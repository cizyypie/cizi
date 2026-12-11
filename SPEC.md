# Life-First Content OS — Spec (v1)

A personal, dark-mode web app for one creator: messy morning thoughts → hook + zero-face shot list in under 2 minutes.

Core rule: **Document life, NOT as content.** The creator is the niche. Goal is **3 posts/week**, never daily pressure.

Source method (from @anatta.ha's guide):

1. **Be friends with your own thoughts.** No music, no podcast, nothing in your ears. Write 2 pages every morning. Try it for 1 week first.
2. **Find meaning.** It doesn't need to be big. A little happiness or something you just learned is worth sharing, because it might help someone. It's a chance to *be a blessing for others*.
3. **Hook strategically, tell honestly.** "Your story can be the realest thing you've ever told, and it won't matter if nobody makes it past the first two seconds."

---

## 1. Basics

| Decision | Choice |
|---|---|
| Users | Only the owner. No login, no accounts. |
| Where it runs | Laptop only. `npm run dev`, opened in Brave at localhost. Never deployed. |
| Stack | Next.js (App Router) + TypeScript + Tailwind. Built-in server routes hold the API key and read/write files. |
| AI | Gemini API, free-tier Flash model (`gemini-flash-latest`), via `@google/genai`, called **only from the server**. Key in `.env.local` as `GEMINI_API_KEY`. When Gemini is busy (503) the app alternates with `gemini-flash-lite-latest`, waiting 2s, 5s, then 9s between rounds; a rate-limited model is dropped. Only then does it show "Gemini is busy right now". |
| Storage | Plain files in `data/` (gitignored). Journal: `data/journal/YYYY-MM-DD.md`. Everything else: JSON in `data/`. |
| Tests | Vitest, logic only (see §9). AI output is not tested automatically. |

### Privacy rules

- On the Gemini **free tier**, Google may use what you send to improve its products, and human reviewers may read it. A Gemini Plus subscription does **not** change this, because API billing is separate.
- Nothing is sent to the AI automatically. The journal leaves the laptop only when **Find Content Seeds** is clicked, and only that day's entry.
- Any paragraph starting with `//` is **never sent**. It's stripped on the server before the API call.
- No AI calls while typing.

---

## 2. Voice

- The app's own interface (buttons, menus, labels) is in **English**.
- Generated content follows two toggles. Both remember the last choice.
  - **Tone:** `Indo-English` (default) · `Full English` · `Casual Indo`
  - **Pronouns:** `gue/lo` · `aku/kamu`
- Indo-English means natural Jakarta Gen-Z code-switching: conversational, honest, grounded, slightly reflective. Examples: *"Jujur, kemarin gue baru sadar..."*, *"Lowkey capek tapi ternyata..."*, *"Pelan-pelan belajar buat lock in..."*
- Never write stiff corporate Indonesian or cringey "guru" marketing clichés.
- **My Voice card:** the user pastes 5–10 things they've really written (captions, notes, messages). Every generation imitates that voice. This text is sent with each call.
- **The toggles always decide the language.** Style cards copy structure and rhythm only, never wording or language.

### Never copy the inspiration creators

- Generated content never names, tags or quotes the inspiration creators (or any other creator or brand), and has no @handles at all.
- Their real lines are **never sent to the AI**. Style cards hold abstract hook *patterns*, e.g. `[soft first-person wish about a boring chore]`.
- Every AI result is checked (`lib/guard.ts`) for names, handles, brands and any 5-word run copied from their real posts. If anything is found, the app asks again once in different words; if it is still there, the offending sentence is cut.
- Saved style-card fields that contain a creator's line fall back to the default.
- Handles appear only in Settings, as a private reference.

---

## 3. v1 flow

### Step 1: Silence Mode (morning pages)

- A full-screen editor. Only the text and a thin progress bar are visible. The user types or pastes.
- Target is **750 words**, shown as a progress bar. It's **not a gate**: seeds can be extracted at any length.
- An optional **10-minute timer** ends with a **silent visual cue**, never a sound.
- **7-day tracker:** a day counts when the entry reaches 750 words **or** the timer finishes.
- Autosaves to `data/journal/YYYY-MM-DD.md`.

### Step 2: Find Content Seeds

- One click sends that day's entry (with `//` paragraphs stripped).
- Returns **3–5 seeds**: small, real moments such as a tiny happiness, something just learned, or an honest struggle. No fake or robotic topics. Each seed keeps the user's own words where possible.
- The user **stars** seeds to keep them; starred seeds become board cards. Unstarred seeds are discarded.

### Step 3: Find Meaning + hooks (one AI call after picking a seed)

Returns:

- the suggested **series** (one of the 4 in §4), which the user can change
- **how this helps someone**: the "be a blessing for others" angle, in one or two lines
- **3 hooks**, always these three types, each written in the series' style:
  1. **Deep / existential question.** Examples: *"What are the odds of you dying?"*, *"Do you like the person you're becoming?"*
  2. **Relatable callout / curiosity question**
  3. **Honest confession**

### Step 4: B-roll output (one AI call after picking a hook)

Low energy, zero-face reel. Returns:

- an **honest mini-story**: unfiltered and a little vulnerable
- a **closing question**: natural, makes people want to share or save. No "comment KEYWORD" CTAs in v1.
- a **3-clip shot list** of desk or bedroom shots (e.g. typing code, journal pages, morning drink)
- **exact on-screen hook text**, including the series label (`Day X` or `#N`)
- a **short voiceover / caption**

Every AI step has a **Regenerate** button. The user chooses at each step; the AI never picks for them.

### Layout

- **Silence Mode** is its own full-screen view.
- **Create** screen has 3 columns: `Seeds` | `Meaning` | `Hook → B-roll`.
- **Board** is its own tab.
- **Settings:** toggles, style cards, My Voice, series start dates.

---

## 4. Series

The list of 4 series is fixed in v1. Each series has an editable style card (§5).

| Series | Inspired by | Label |
|---|---|---|
| Self-as-Niche Reflections | @anatta.ha | `#N` (episode count) |
| Tech & Builder Logs | @gazisj | `#N` |
| Discipline & Focus Sprints | @aliciaeva9 | `Day X` (days since a start date the user sets) |
| Intentional Glow-Up Notes | @fridericiana | `Day X` |

Day numbers may skip (Day 15, 24, 42…), which is compatible with posting 3 times a week.

---

## 5. Style cards (seed content, editable in Settings)

Built from creator studies (Meta AI, Dec 2026). They describe **structure only**, as abstract patterns. The creators' real lines are kept out of this file and out of every prompt.

### Self-as-Niche Reflections — @anatta.ha

- **Hook shape:** a soft, first-person confession or premise over a close everyday shot. Never a loud promise.
- **Story beats:** small personal premise → a chronological chain of tiny rituals ("First… / Then… / Afterward…", or timestamps) → a vulnerable admission or reframe that gives the ordinary moment meaning → soft landing.
- **Ending:** a reflective line, a still shot (tea, food, street), or a wave. Low-key.
- **Pacing:** calm, slow, unhurried. Soft voice, gentle cuts.
- **Honesty moves:** keep the failed version in. Show the mess (dishes, acne, loneliness, disliking school). Find meaning *without* turning it into a productivity win.
- **Visual:** warm natural light, cozy home or cafe, close-ups of hands making things, handwritten-style text, timestamps.
- **Core idea:** an ordinary life is enough when you're curious about it.
- **Hook patterns:** [soft first-person wish about a boring chore] · [quiet confession about liking something people pity] · [one-line identity question to yourself] · [premise that undersells your day, then a twist]

### Tech & Builder Logs — @gazisj

- **Hook shape:** on-screen `POV:` plus an absurd but relatable premise, then an immediate cut to the desk or the object. Promise a build, not a tutorial.
- **Story beats:** absurd premise → the problem in plain words, often a joke about work or meetings → plan or sketch → code or assemble (screen recordings, desk shots) → **friction**: it breaks, or "I've never used this before" → payoff demo with a self-deprecating reaction.
- **Ending:** the working demo, a joke, a part-2 tease, or a reflective lesson for career posts.
- **Pacing:** fast cuts over a deadpan voiceover for builds. Calm and reflective for career posts.
- **Honesty moves:** show inexperience and bugs on camera. Undercut the glamour (burnout, boring work). Builds can be impractical on purpose: curiosity, not a productivity funnel.
- **Visual:** night desk setup, LED ambient light, screen recordings, hands on keyboard or hardware, white on-screen text, timestamps.
- **Hook patterns:** [POV: + an absurd fix for a small daily annoyance] · [build a (thing) with me in (unlikely place / constraint)] · [spend X hours with me as a (role) + twist]

### Discipline & Focus Sprints — @aliciaeva9

- **Hook shape:** on-screen text first, usually `pov:` or a "kamu…" callout naming a relatable bad habit.
- **Story beats:** callout → reframe the habit in one blunt line → **one concrete rule or a small numbered system** → proof from your own routine in B-roll → a pledge or challenge ending.
- **Ending:** a pledge invite or a black-screen payoff line (a mantra or a number). Adapted to a closing question in v1.
- **Pacing:** fast and energetic for talking parts. Fast-cut montages to music. Calmer for carousels.
- **Honesty moves:** only teach what you have personally done, including past failures (snoozing, quitting after 3 days). Use **specific small numbers** (10-minute walk, 5-minute start, 90 days) instead of vague motivation.
- **Visual:** big bold on-screen text, numbered tips, gym, walking or desk B-roll.
- **Hook patterns:** [pov: you try (one habit) for (N) days] · [ALL-CAPS callout of a tiny bad habit everyone does] · [N-DAY challenge to fix (one small thing)] · [question naming an insecurity + blunt one-word answer]

### Intentional Glow-Up Notes — @fridericiana

- **Hook shape:** open on the "before", with on-screen text stating the old mindset, then a hard cut to the "after". Same person, same year, same outfit.
- **Story beats:** before (survival mode, not caring) → contrast on Day X → **proof list of small habits** → reframe (more confident, more at home in yourself) → invite people to follow along.
- **Ending:** a follow-along invite or a reflective affirmation. Reflective posts end with a community question.
- **Pacing:** fast before/after cuts and upbeat music, but self-deprecating, not hype.
- **Honesty moves:** admit ongoing failures (still up late, stress eating). Self-roast. Use **specific checkable details** (Day X, step counts, times).
- **Visual:** soft, bright palette, selfie-style handheld, bilingual on-screen text, day-count labels.
- **Hook patterns:** [the doubt you had ("can't change that fast") → one-word answer] · [same person / same year / same outfit, but…] · [old excuse in your own words, then the cut] · ["want to change, but it's too late" type thought, then proof]

---

## 6. Board (3x/week)

- Columns: `Morning Seeds` → `Hooked & Scripted` → `Filmed (Low-Effort)` → `Posted (3/Week Goal)`.
- Starred seeds become cards in **Morning Seeds**.
- Generating a script moves the card to **Hooked & Scripted** automatically. **Filmed** and **Posted** are manual drags.
- Format tags: `Short-Form` (v1 only produces this), `Carousel`, `Long-Form`.
- A week runs **Monday–Sunday, Asia/Jakarta**.
- Reaching 3 posts fills the counter, and the week gets a mark in a row of weeks.
- No warnings, no "you missed", no overdue cards, no confetti.

---

## 7. Visual design

- Canvas `#0D0D0F`, text `#F4F4F0`, subtle bordered cards.
- Muted accents for format tags: soft purple, sage green, terracotta.
- Minimal and fast, inspired by a black digital whiteboard.

---

## 8. Studios (v1.1)

Step 3 is now **Make it**, with four formats. Each one saves on the board card and moves it to Hooked & Scripted.

| Format | Energy | What you get |
|---|---|---|
| B-roll | low, zero-face | 3-clip shot list, on-screen text, voiceover, honest story, closing question |
| Reel script | high, talking-head | timed beats (say / action / on-screen), filming plan (setting, camera, light, props, B-roll, tips), caption; **Expand to Long-Form** gives a 3–5 min outline (card tag becomes `Long-Form`) |
| Carousel | medium | **Carousel Studio**: 5–7 editable slides (cover = hook, steps, honest takeaway, optional question) |
| Short video | low | **Short Video Studio**: a 4–12 s silent text or quote video |

**Carousel Studio**
- Edit: slide list (reorder, add, delete), the 1080×1350 slide, and a panel for text, layout, alignment, title size, background colour, a **background photo** (darken slider 0–90 %, "Use on all slides"), a framed **photo in the slide**, and stickers.
- **Instagram preview**: a lookalike phone feed post (your handle, swipeable slides, dots, action icons, caption). It is drawn in the app with no Instagram logo, and it has **no download**.
- Download: plain slides only, no Instagram frame. One slide as PNG, or all slides + `caption.txt` as a zip.

**Short Video Studio**
- One quote, or 2–4 text beats that appear in turn; length, text size and position, background, your own photo or clip, stickers.
- The preview plays inside a Reels-style frame (can be switched off). Download records a plain 1080×1920 MP4 (WebM if the browser can't record MP4), silent so music can be added in Instagram. The tab must stay open while it records.

**Stickers**: about 60 icons drawn for this app, 24 Gen-Z text stickers and 100 emoji. They're tagged by series, so the AI places related ones on each slide or frame and suggests more under "Related". Drag, resize, rotate, recolor, duplicate and delete. Auto-placed stickers keep clear of the text, and on videos they stay out of the Reels caption and button area.

**Uploads** are stored in `data/uploads/` and never sent to the AI.

Your **handle** (Settings) appears only on slides and in the previews.

## 8a. Picking work back up (v1.2)

Closing the app never loses progress, and the AI never re-writes something on its own.

- **Seeds are saved per day** (`data/seeds/YYYY-MM-DD.json`). Reopening shows the same seeds; new ones only come from **Regenerate**.
- **Picking a seed keeps a draft card** holding its meaning, chosen hook and everything made from it. Drafts stay off the Board until starred or scripted. Unstarring a seed turns it back into a draft, so nothing is lost.
- Reopening a seed or format shows what's saved. The AI only runs when a format hasn't been written yet. B-roll and Reel scripts are also re-written when you pick a different hook. A carousel or short video is never replaced without asking, because you may have edited it. It shows "written for an earlier hook" instead.
- Create remembers where you were (section, day, card, format).

**Create menu**
- **Make**: seeds → meaning → make it, for today or any earlier page.
- **Journal**: every page with word count and whether it counted. Continue writing an unfinished page in Silence Mode; finishing it marks *that* day on the tracker. Find (or reopen) its seeds.
- **In progress**: drafts and unposted cards with their stage. Resume, open a studio, or discard a draft.
- **Studios**: every carousel (cover thumbnail) and short video, to reopen in its studio.

## 8b. Still out of scope

- **Creator DNA Remix bar.**
- Adding or renaming series.

---

## 9. Done criteria for v1

1. A real morning entry becomes a finished B-roll script, starting from **Find Content Seeds**, in **under 2 minutes**.
2. At least 1 of every 3 scripts is postable with only light edits.
3. Vitest covers: word count, the weekly post count (Mon–Sun, Jakarta), the `//` filter, and the Day X / #N labels.
