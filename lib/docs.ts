import type { CarouselAi, ShortAi } from "./prompts";
import { autoPlace, isKnownRef } from "./stickers";
import type { Bg, CarouselDoc, ShortVideoDoc, Slide } from "./types";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n || lo)));

/** Alternating dark backgrounds keep a carousel cohesive; the cover and takeaway stand out a little. */
const SLIDE_BG: Record<Slide["kind"], Bg> = { cover: "ink", step: "charcoal", takeaway: "plum", question: "ink" };

export function newSlideId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function blankSlide(kind: Slide["kind"] = "step"): Slide {
  return {
    id: newSlideId(),
    kind,
    title: "",
    body: "",
    layout: kind === "cover" ? "center" : "top",
    align: "left",
    titleSize: kind === "cover" ? 96 : 64,
    bg: SLIDE_BG[kind],
    stickers: [],
  };
}

export function toCarouselDoc(ai: CarouselAi): CarouselDoc {
  const slides = ai.slides.slice(0, 7).map((s, i) => ({
    ...blankSlide(s.kind),
    title: s.title.trim(),
    body: s.body.trim(),
    stickers: autoPlace(s.stickers, i, 4, s.kind === "cover" || s.kind === "question" ? "cover" : "top-text"),
  }));
  if (slides.length && slides[0].kind !== "cover") slides[0] = { ...slides[0], kind: "cover", titleSize: 96, layout: "center" };
  return {
    slides,
    caption: ai.caption.trim(),
    closingQuestion: ai.closingQuestion.trim(),
    related: [...new Set(ai.related.filter(isKnownRef))],
  };
}

export function toShortDoc(ai: ShortAi): ShortVideoDoc {
  const lines = ai.lines.map((l) => l.trim()).filter(Boolean).slice(0, ai.style === "quote" ? 1 : 4);
  return {
    lines: lines.length ? lines : [""],
    style: ai.style,
    durationSec: clamp(ai.durationSec, 4, 12),
    bg: "ink",
    textPos: "center",
    textSize: ai.style === "quote" ? 76 : 68,
    stickers: autoPlace(ai.stickers, 0, 3, "video"),
    caption: ai.caption.trim(),
    closingQuestion: ai.closingQuestion.trim(),
    related: [...new Set(ai.related.filter(isKnownRef))],
  };
}

/** A carousel you write yourself: cover, two steps and a takeaway, no AI. */
export function blankCarousel(): CarouselDoc {
  return {
    slides: [blankSlide("cover"), blankSlide("step"), blankSlide("step"), blankSlide("takeaway")],
    caption: "",
    closingQuestion: "",
    related: [],
  };
}

/** A short video you write yourself: one quote, no AI. */
export function blankShort(): ShortVideoDoc {
  return {
    lines: [""],
    style: "quote",
    durationSec: 6,
    bg: "ink",
    textPos: "center",
    textSize: 76,
    stickers: [],
    caption: "",
    closingQuestion: "",
    related: [],
  };
}
