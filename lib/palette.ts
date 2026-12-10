import type { Bg } from "./types";

/** Slide / video backgrounds: the app's muted palette, each with a readable text color and accent. */
export const BGS: Record<Bg, { fill: string; text: string; accent: string; label: string }> = {
  ink: { fill: "#0D0D0F", text: "#F4F4F0", accent: "#A99BD4", label: "Ink" },
  charcoal: { fill: "#1C1C21", text: "#F4F4F0", accent: "#9CB59A", label: "Charcoal" },
  cream: { fill: "#F4F4F0", text: "#0D0D0F", accent: "#C9826B", label: "Cream" },
  purple: { fill: "#A99BD4", text: "#0D0D0F", accent: "#F4F4F0", label: "Soft purple" },
  plum: { fill: "#2A2438", text: "#F4F4F0", accent: "#A99BD4", label: "Plum" },
  sage: { fill: "#9CB59A", text: "#0D0D0F", accent: "#F4F4F0", label: "Sage" },
  moss: { fill: "#1F2A20", text: "#F4F4F0", accent: "#9CB59A", label: "Moss" },
  terracotta: { fill: "#C9826B", text: "#0D0D0F", accent: "#F4F4F0", label: "Terracotta" },
  clay: { fill: "#3A2620", text: "#F4F4F0", accent: "#C9826B", label: "Clay" },
};

export const BG_IDS = Object.keys(BGS) as Bg[];

/** Sticker colors. */
export const INKS = ["#F4F4F0", "#0D0D0F", "#A99BD4", "#9CB59A", "#C9826B", "#E8C872"];
