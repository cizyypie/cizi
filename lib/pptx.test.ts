import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { blankCarousel, blankShort } from "./docs";
import { buildCarouselPptx, buildShortPptx } from "./pptx";

describe("pptx builder", () => {
  it("builds a valid 4:5 PPTX zip for a carousel with escaped XML", async () => {
    const doc = blankCarousel();
    doc.slides[0].title = "Life & <Work> \"Quotes\"";
    doc.slides[0].body = "Line 1\nLine 2";

    const buf = await buildCarouselPptx(doc, "joan");
    const zip = await JSZip.loadAsync(buf);

    expect(zip.file("[Content_Types].xml")).toBeTruthy();
    expect(zip.file("ppt/presentation.xml")).toBeTruthy();
    expect(zip.file("ppt/slides/slide1.xml")).toBeTruthy();

    const slide1 = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(slide1).toContain("Life &amp; &lt;Work&gt; &quot;Quotes&quot;");
    expect(slide1).toContain("Line 1");
    expect(slide1).toContain("Line 2");
    expect(slide1).toContain("@joan");
  });

  it("embeds local images when an image loader is provided", async () => {
    const doc = blankCarousel();
    doc.slides[0].bgImage = "/api/uploads/test.png";

    const fakePng = Buffer.from([137, 80, 78, 71]);
    const buf = await buildCarouselPptx(doc, "joan", async () => ({ data: fakePng, ext: "png" }));
    const zip = await JSZip.loadAsync(buf);

    expect(zip.file("ppt/media/image1.png")).toBeTruthy();
    const contentTypes = await zip.file("[Content_Types].xml")!.async("string");
    expect(contentTypes).toContain('Extension="png"');
  });

  it("builds a 9:16 PPTX with one slide per beat for a short video", async () => {
    const doc = blankShort();
    doc.lines = ["First thought", "Second thought", "Third thought"];

    const buf = await buildShortPptx(doc, "@joan");
    const zip = await JSZip.loadAsync(buf);

    expect(zip.file("ppt/slides/slide1.xml")).toBeTruthy();
    expect(zip.file("ppt/slides/slide2.xml")).toBeTruthy();
    expect(zip.file("ppt/slides/slide3.xml")).toBeTruthy();

    const slide2 = await zip.file("ppt/slides/slide2.xml")!.async("string");
    expect(slide2).toContain("Second thought");
    expect(slide2).toContain("@joan");
    expect(slide2).not.toContain("@@joan");
  });
});
