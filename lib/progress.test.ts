import { describe, expect, it } from "vitest";
import { blankSlide } from "./docs";
import { blankCarousel } from "./docs";
import {
  cardTitle,
  createDraftCard,
  editedAgo,
  hasFormat,
  inProgress,
  inStudio,
  isFresh,
  mainFormat,
  normalizeSlide,
  onBoard,
  shouldAutoMake,
  stage,
  withHook,
} from "./progress";
import type { Card } from "./types";

const seed = { title: "t", quote: "q", kind: "other" as const, why: "w" };
const hook = (text: string) => ({ type: "honest-confession" as const, text });
function card(p: Partial<Card> = {}): Card {
  return { id: "c", seed, column: "seeds", format: "Short-Form", createdAt: "2026-12-10T00:00:00Z", ...p };
}
const carousel = { slides: [], caption: "", closingQuestion: "", related: [] };
const script = { story: "", closingQuestion: "", shots: [], onScreenText: "", voiceover: "" };

describe("shouldAutoMake", () => {
  it("writes a format that doesn't exist yet", () => {
    expect(shouldAutoMake(null, "carousel", "h1")).toBe(true);
    expect(shouldAutoMake(card(), "broll", "h1")).toBe(true);
  });

  it("never rewrites a format that was made for this hook", () => {
    const c = card({ carousel, script, madeFor: { carousel: "h1", broll: "h1" } });
    expect(shouldAutoMake(c, "carousel", "h1")).toBe(false);
    expect(shouldAutoMake(c, "broll", "h1")).toBe(false);
  });

  it("rewrites scripts for a new hook, but never an edited carousel or short video", () => {
    const c = card({ carousel, script, madeFor: { carousel: "h1", broll: "h1" } });
    expect(shouldAutoMake(c, "broll", "h2")).toBe(true);
    expect(shouldAutoMake(c, "carousel", "h2")).toBe(false);
  });

  it("treats older cards without madeFor as made for their saved hook", () => {
    const c = card({ carousel, hook: hook("h1") });
    expect(isFresh(c, "carousel", "h1")).toBe(true);
    expect(isFresh(c, "carousel", "h2")).toBe(false);
  });
});

describe("withHook", () => {
  it("keeps older formats marked as written for the previous hook", () => {
    const c = card({ carousel, hook: hook("h1") });
    const next = { ...c, ...withHook(c, hook("h2")) };
    expect(next.hook?.text).toBe("h2");
    expect(isFresh(next, "carousel", "h2")).toBe(false);
    expect(isFresh(next, "carousel", "h1")).toBe(true);
  });
});

describe("stage / lists", () => {
  it("follows how far a card got", () => {
    expect(stage(card())).toBe("seed");
    expect(stage(card({ meaning: { series: "builder", helpsSomeone: "", hooks: [] } }))).toBe("meaning");
    expect(stage(card({ hook: hook("h") }))).toBe("hook");
    expect(stage(card({ script }))).toBe("made");
    expect(hasFormat(card({ script }), "broll")).toBe(true);
  });

  it("keeps drafts off the board and posted cards out of In progress", () => {
    const cards = [
      card({ id: "a", draft: true, createdAt: "2026-12-09T00:00:00Z" }),
      card({ id: "b", column: "posted" }),
      card({ id: "c", column: "scripted", createdAt: "2026-12-11T00:00:00Z" }),
    ];
    expect(onBoard(cards).map((c) => c.id)).toEqual(["b", "c"]);
    expect(inProgress(cards).map((c) => c.id)).toEqual(["c", "a"]);
  });
});

describe("normalizeSlide", () => {
  it("moves an old full-bleed image to the background", () => {
    const s = normalizeSlide({ ...blankSlide(), image: "/api/uploads/x.jpg", imageMode: "full" });
    expect(s.bgImage).toBe("/api/uploads/x.jpg");
    expect(s.image).toBeUndefined();
    expect(s.bgDim).toBe(55);
  });
  it("keeps a framed photo where it is", () => {
    const s = normalizeSlide({ ...blankSlide(), image: "/api/uploads/x.jpg", imageMode: "frame" });
    expect(s.image).toBe("/api/uploads/x.jpg");
    expect(s.bgImage).toBeUndefined();
  });
});

describe("home helpers", () => {
  it("says how long ago something was edited", () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    expect(editedAgo("2026-12-11T11:59:40Z", now)).toBe("just now");
    expect(editedAgo("2026-12-11T11:55:00Z", now)).toBe("5 min ago");
    expect(editedAgo("2026-12-11T09:00:00Z", now)).toBe("3 h ago");
    expect(editedAgo("2026-12-10T10:00:00Z", now)).toBe("yesterday");
    expect(editedAgo("2026-12-03T12:00:00Z", now)).toBe("8 days ago");
    expect(editedAgo("2026-11-13T12:00:00Z", now)).toBe("4 weeks ago");
    expect(editedAgo("2026-08-11T12:00:00Z", now)).toBe("4 months ago");
  });

  it("sorts In progress by last edit", () => {
    const cards = [
      card({ id: "old-edit", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-11T00:00:00Z" }),
      card({ id: "new", createdAt: "2026-12-10T00:00:00Z" }),
    ];
    expect(inProgress(cards).map((c) => c.id)).toEqual(["old-edit", "new"]);
  });

  it("shows a card as the format you were last on", () => {
    expect(mainFormat(card({ script, carousel, lastFormat: "carousel" }))).toBe("carousel");
    expect(mainFormat(card({ script, lastFormat: "short" }))).toBe("broll");
    expect(mainFormat(card())).toBeNull();
  });

  it("names a blank carousel after its cover", () => {
    const doc = blankCarousel();
    const c = card({ blank: true, seed: { ...seed, title: "Untitled carousel" }, carousel: doc });
    expect(cardTitle(c)).toBe("Untitled carousel");
    doc.slides[0].title = "Kopi pertama\ngue";
    expect(cardTitle(c)).toBe("Kopi pertama");
  });

  it("creates an independent draft from the same journal without touching old progress", () => {
    const oldProgress = card({
      id: "old-broll",
      seed,
      seedDate: "2026-12-10",
      script,
      lastFormat: "broll",
      column: "scripted",
      updatedAt: "2026-12-10T08:00:00Z",
    });
    const newDraft = createDraftCard({
      seed,
      date: "2026-12-10",
      format: "carousel",
      id: "new-carousel",
      now: "2026-12-11T09:00:00Z",
    });
    const all = [oldProgress, newDraft];

    // Both exist independently in progress, newest first; old progress is untouched.
    expect(inProgress(all).map((c) => c.id)).toEqual(["new-carousel", "old-broll"]);
    expect(oldProgress.carousel).toBeUndefined();
    expect(oldProgress.lastFormat).toBe("broll");
    expect(newDraft.draft).toBe(true);
    expect(newDraft.format).toBe("Carousel");
    expect(newDraft.lastFormat).toBe("carousel");
    expect(newDraft.seedDate).toBe("2026-12-10");

    // Each shows up in its own studio only.
    expect(inStudio(all, "broll").map((c) => c.id)).toEqual(["old-broll"]);
    expect(inStudio(all, "carousel").map((c) => c.id)).toEqual(["new-carousel"]);
    expect(inStudio(all, "short")).toEqual([]);
  });

  it("does not put a card made in another format into a studio just because lastFormat switched", () => {
    const brollCard = card({ id: "b", script, lastFormat: "short" });
    expect(inStudio([brollCard], "broll").map((c) => c.id)).toEqual(["b"]);
    expect(inStudio([brollCard], "short")).toEqual([]);
  });
});
