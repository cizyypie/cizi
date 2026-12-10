import { describe, expect, it } from "vitest";
import { checkText, findViolations, scrub, scrubText } from "./guard";

describe("checkText", () => {
  it("flags handles, names and brands", () => {
    expect(checkText("terinspirasi dari @fridericiana")?.kind).toBe("mention");
    expect(checkText("kayak Gazi Jarin bilang")?.kind).toBe("mention");
    expect(checkText("ikut #JadiCentil dong")?.kind).toBe("mention");
    expect(checkText("tag temen lo @rina.dev")?.kind).toBe("mention");
  });

  it("flags a 5-word run copied from a real line, ignoring case and punctuation", () => {
    expect(checkText("Jujur, I WISH I didn't have to do dishes hari ini")?.kind).toBe("copy");
    expect(checkText("pov: kamu coba fokus selama 90 hari")?.kind).toBe("copy");
  });

  it("flags short real lines as a whole phrase", () => {
    expect(checkText("ingat: semangat is a feeling, bukan rencana")?.kind).toBe("copy");
  });

  it("lets original writing through", () => {
    expect(checkText("Jujur, kemarin gue baru sadar gue scroll 3 jam tanpa sadar.")).toBeNull();
    expect(checkText("Do you like the person you're becoming?")?.kind).toBe("copy"); // the guide's own example hook
    expect(checkText("Lo suka gak sama versi diri lo yang sekarang?")).toBeNull();
    expect(checkText("Who are you when nobody is watching?")).toBeNull();
    expect(checkText("email gue: nama@gmail.com")?.kind).toBe("mention"); // any @ is treated as a tag, on purpose
  });
});

describe("findViolations", () => {
  it("walks nested objects and arrays and reports paths", () => {
    const out = {
      story: "pagi ini tenang.",
      shots: [{ clip: "tangan ngetik" }, { clip: "kayak @anatta.ha" }],
    };
    expect(findViolations(out)).toEqual([{ path: "shots[1].clip", kind: "mention", match: "@anatta.ha" }]);
  });
});

describe("scrub", () => {
  it("removes mentions and drops copied sentences, keeping the rest", () => {
    expect(scrubText("Shoutout @gazisj buat ide ini. Gue bikin game kecil.")).toBe("Shoutout buat ide ini. Gue bikin game kecil.");
    expect(scrubText("Mau berubah sih tapi udah telat. Tapi gue mulai jalan pagi.")).toBe("Tapi gue mulai jalan pagi.");
  });
  it("cleans every string in an object", () => {
    expect(scrub({ a: "hai @x.y", b: [1, "bersih"] })).toEqual({ a: "hai", b: [1, "bersih"] });
  });
});

describe("default style cards", () => {
  it("contain no creator names or real lines", async () => {
    const { DEFAULT_STYLE_CARDS } = await import("./series");
    expect(findViolations(DEFAULT_STYLE_CARDS)).toEqual([]);
  });
});
