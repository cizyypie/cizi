import { describe, expect, it } from "vitest";
import { toCarouselDoc, toShortDoc } from "./docs";
import { stickerSvg } from "./stickers";

describe("toCarouselDoc", () => {
  it("keeps up to 7 slides, forces a cover first, places only known stickers", () => {
    const doc = toCarouselDoc({
      slides: Array.from({ length: 9 }, (_, i) => ({
        kind: i === 0 ? ("step" as const) : ("step" as const),
        title: ` Slide ${i} `,
        body: "b",
        stickers: ["svg:coffee", "svg:not-a-sticker", "emoji:☕", "text:jujur"],
      })),
      caption: "c",
      closingQuestion: "q?",
      related: ["svg:tea", "svg:tea", "svg:nope"],
    });
    expect(doc.slides).toHaveLength(7);
    expect(doc.slides[0].kind).toBe("cover");
    expect(doc.slides[0].title).toBe("Slide 0");
    expect(doc.slides[0].stickers.map((s) => s.ref)).toEqual(["svg:coffee", "emoji:☕", "text:jujur"]);
    expect(doc.related).toEqual(["svg:tea"]);
  });
});

describe("toShortDoc", () => {
  it("clamps duration and keeps one line for quotes", () => {
    const doc = toShortDoc({
      style: "quote",
      lines: ["satu", "dua"],
      durationSec: 30,
      stickers: [],
      caption: "",
      closingQuestion: "",
      related: [],
    });
    expect(doc.lines).toEqual(["satu"]);
    expect(doc.durationSec).toBe(12);
  });
});

describe("stickerSvg", () => {
  it("colors icons and escapes text stickers", () => {
    expect(stickerSvg("svg:dots", "#ff0000")!.svg).toContain('fill="#ff0000"');
    expect(stickerSvg("text:a<b", "#A99BD4")!.svg).toContain("a&lt;b");
    expect(stickerSvg("emoji:☕", "#fff")).toBeNull();
  });
});

describe("sticker placement", () => {
  it("keeps auto-placed stickers off the title on step slides and out of the Reels UI on videos", () => {
    const refs = ["svg:tea", "svg:sun", "svg:moon", "svg:cloud", "svg:leaf"];
    const doc = toCarouselDoc({
      slides: [
        { kind: "cover", title: "c", body: "", stickers: refs },
        { kind: "step", title: "s", body: "b", stickers: refs },
      ],
      caption: "",
      closingQuestion: "",
      related: [],
    });
    for (const s of doc.slides[1].stickers) expect(s.y).toBeGreaterThanOrEqual(55);
    const short = toShortDoc({ style: "beats", lines: ["a"], durationSec: 6, stickers: refs, caption: "", closingQuestion: "", related: [] });
    for (const s of short.stickers) {
      expect(s.y).toBeLessThanOrEqual(75);
      expect(s.x).toBeLessThanOrEqual(82);
    }
  });
});
