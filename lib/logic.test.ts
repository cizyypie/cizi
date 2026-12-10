import { describe, expect, it } from "vitest";
import {
  countWords,
  jakartaDate,
  postedThisWeek,
  sevenDayTracker,
  seriesLabel,
  stripPrivate,
  weekMarks,
  weekStart,
} from "./logic";
import type { Card } from "./types";

const seed = { title: "t", quote: "q", kind: "other" as const, why: "w" };
function card(partial: Partial<Card>): Card {
  return { id: Math.random().toString(36), seed, column: "seeds", format: "Short-Form", createdAt: "", ...partial };
}

describe("countWords", () => {
  it("counts words across spaces and newlines", () => {
    expect(countWords("Jujur,  kemarin gue\nbaru sadar...")).toBe(5);
  });
  it("is 0 for empty or blank text", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  \n\t ")).toBe(0);
  });
});

describe("stripPrivate", () => {
  it("removes paragraphs starting with //", () => {
    const text = "pagi ini tenang.\n\n// nama temen gue: Rina\nmasih kepikiran\n\nbelajar git rebase";
    expect(stripPrivate(text)).toBe("pagi ini tenang.\n\nbelajar git rebase");
  });
  it("handles leading spaces and whitespace-only separators", () => {
    expect(stripPrivate("   // secret\n  \nkeep")).toBe("keep");
  });
  it("keeps // that is not at the start of a paragraph", () => {
    expect(stripPrivate("see https://x.com // not private")).toBe("see https://x.com // not private");
  });
});

describe("jakartaDate", () => {
  it("uses Jakarta time (UTC+7)", () => {
    // 2026-12-10 18:30 UTC is already 2026-12-11 01:30 in Jakarta
    expect(jakartaDate(new Date("2026-12-10T18:30:00Z"))).toBe("2026-12-11");
    expect(jakartaDate(new Date("2026-12-10T16:59:00Z"))).toBe("2026-12-10");
  });
});

describe("weekStart", () => {
  it("returns the Monday of the week", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-07"); // Thursday
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday ends the same week
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
  });
});

describe("postedThisWeek / weekMarks", () => {
  const cards = [
    card({ column: "posted", postedAt: "2026-12-07T02:00:00Z" }), // Mon, this week
    card({ column: "posted", postedAt: "2026-12-13T16:00:00Z" }), // Sun 23:00 Jakarta, this week
    card({ column: "posted", postedAt: "2026-12-13T17:30:00Z" }), // Mon 00:30 Jakarta, next week
    card({ column: "posted", postedAt: "2026-12-06T10:00:00Z" }), // last week
    card({ column: "filmed", postedAt: "2026-12-08T10:00:00Z" }), // not posted
  ];
  it("counts only posted cards in the Jakarta Mon–Sun week", () => {
    expect(postedThisWeek(cards, "2026-12-10")).toBe(2);
  });
  it("marks a week as hit at 3 posts", () => {
    const three = [...cards, card({ column: "posted", postedAt: "2026-12-09T03:00:00Z" })];
    const marks = weekMarks(three, "2026-12-10", 2);
    expect(marks).toEqual([
      { weekStart: "2026-11-30", count: 1, hit: false },
      { weekStart: "2026-12-07", count: 3, hit: true },
    ]);
  });
});

describe("sevenDayTracker", () => {
  it("counts a day done by words or timer", () => {
    const days = sevenDayTracker(
      { done: { "2026-12-10": { timer: true }, "2026-12-08": { words: true }, "2026-12-03": { words: true } } },
      "2026-12-10",
    );
    expect(days.map((d) => d.date)).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
    expect(days.map((d) => d.done)).toEqual([false, false, false, false, true, false, true]);
  });
});

describe("seriesLabel", () => {
  it("counts Day X from the start date, Day 1 on the start date", () => {
    expect(seriesLabel({ series: "glowup", cards: [], start: "2026-12-01", today: "2026-12-10" }).label).toBe("Day 10");
    expect(seriesLabel({ series: "discipline", cards: [], start: "2026-12-10", today: "2026-12-10" }).label).toBe(
      "Day 1",
    );
  });
  it("starts Day X at 1 when no start date is set", () => {
    expect(seriesLabel({ series: "discipline", cards: [], today: "2026-12-10" }).label).toBe("Day 1");
  });
  it("numbers episodes per series", () => {
    const cards = [card({ series: "builder", episode: 1 }), card({ series: "builder", episode: 2 }), card({ series: "reflections", episode: 5 })];
    expect(seriesLabel({ series: "builder", cards, today: "2026-12-10" })).toEqual({ label: "#3", episode: 3 });
    expect(seriesLabel({ series: "reflections", cards, today: "2026-12-10" })).toEqual({ label: "#6", episode: 6 });
  });
  it("keeps the label when regenerating the same card in the same series", () => {
    const existing = card({ series: "builder", episode: 2, label: "#2" });
    expect(seriesLabel({ series: "builder", card: existing, cards: [existing], today: "2026-12-10" })).toEqual({
      label: "#2",
      episode: 2,
    });
  });
  it("gives a new label when the card switches series", () => {
    const existing = card({ series: "builder", episode: 2, label: "#2" });
    expect(seriesLabel({ series: "reflections", card: existing, cards: [existing], today: "2026-12-10" })).toEqual({
      label: "#1",
      episode: 1,
    });
  });
});
