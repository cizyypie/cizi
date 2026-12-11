import JSZip from "jszip";
import { BGS } from "./palette";
import { normalizeSlide } from "./progress";
import { contentFontSpec, highlightFontSpec } from "./typography";
import type { CarouselDoc, ShortVideoDoc, Slide, TextAlign } from "./types";

const EMU_PER_INCH = 914_400;

/** 4:5 Instagram carousel (1080×1350 -> 7.5" × 9.375"). */
const CAROUSEL_W = Math.round(7.5 * EMU_PER_INCH);
const CAROUSEL_H = Math.round(9.375 * EMU_PER_INCH);

/** 9:16 short vertical video (1080×1920 -> 5.625" × 10"). */
const SHORT_W = Math.round(5.625 * EMU_PER_INCH);
const SHORT_H = Math.round(10 * EMU_PER_INCH);

export interface LoadedImage {
  data: Buffer;
  ext: string;
}

export type ImageLoader = (url: string) => Promise<LoadedImage | null>;

interface TextBox {
  id: number;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  fontSizePt: number;
  fontFace?: string;
  bold?: boolean;
  align: "l" | "ctr" | "r";
}

function pptxAlign(align?: TextAlign): "l" | "ctr" | "r" {
  if (align === "center") return "ctr";
  if (align === "right") return "r";
  return "l";
}

interface ImageBox {
  id: number;
  name: string;
  rId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BuiltSlide {
  bgHex: string;
  texts: TextBox[];
  images: ImageBox[];
  media: { rId: string; target: string; data: Buffer; ext: string }[];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hex6(color: string): string {
  return color.replace(/^#/, "").toUpperCase();
}

function renderTextBox(box: TextBox): string {
  const lines = box.text.split(/\r?\n/);
  const sz = Math.max(800, Math.round(box.fontSizePt * 100));
  const face = escapeXml(box.fontFace ?? "Arial");
  const paragraphs = lines
    .map(
      (line) =>
        `<a:p><a:pPr algn="${box.align}"/><a:r><a:rPr lang="en-US" sz="${sz}" b="${box.bold ? "1" : "0"}" dirty="0"><a:solidFill><a:srgbClr val="${hex6(box.color)}"/></a:solidFill><a:latin typeface="${face}"/></a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`,
    )
    .join("");

  return `<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="${box.id}" name="${escapeXml(box.name)}"/>
    <p:cNvSpPr txBox="1"/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.w}" cy="${box.h}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"/>
    <a:lstStyle/>
    ${paragraphs}
  </p:txBody>
</p:sp>`;
}

function renderImageBox(img: ImageBox): string {
  return `<p:pic>
  <p:nvPicPr>
    <p:cNvPr id="${img.id}" name="${escapeXml(img.name)}"/>
    <p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>
    <p:nvPr/>
  </p:nvPicPr>
  <p:blipFill>
    <a:blip r:embed="${img.rId}"/>
    <a:stretch><a:fillRect/></a:stretch>
  </p:blipFill>
  <p:spPr>
    <a:xfrm><a:off x="${img.x}" y="${img.y}"/><a:ext cx="${img.w}" cy="${img.h}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
  </p:spPr>
</p:pic>`;
}

function renderSlideXml(slide: BuiltSlide): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="${hex6(slide.bgHex)}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm>
      </p:grpSpPr>
      ${slide.images.map(renderImageBox).join("\n")}
      ${slide.texts.map(renderTextBox).join("\n")}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

function renderSlideRels(media: BuiltSlide["media"]): string {
  const mediaRels = media
    .map(
      (m) =>
        `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${m.target}"/>`,
    )
    .join("\n  ");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  ${mediaRels}
</Relationships>`;
}

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

async function packPptx(widthEmu: number, heightEmu: number, slides: BuiltSlide[]): Promise<Buffer> {
  const zip = new JSZip();
  const usedExts = new Set<string>();

  for (const s of slides) {
    for (const m of s.media) {
      usedExts.add(m.ext);
      zip.file(`ppt/media/${m.target}`, m.data);
    }
  }

  const extDefaults = Array.from(usedExts)
    .filter((ext) => MIME_BY_EXT[ext])
    .map((ext) => `<Default Extension="${ext}" ContentType="${MIME_BY_EXT[ext]}"/>`)
    .join("\n  ");

  const slideOverrides = slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
    )
    .join("\n  ");

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${extDefaults}
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`,
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
  );

  const sldIdList = slides
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join("\n    ");

  zip.file(
    "ppt/presentation.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
    ${sldIdList}
  </p:sldIdLst>
  <p:sldSz cx="${widthEmu}" cy="${heightEmu}" type="custom"/>
  <p:notesSz cx="${heightEmu}" cy="${widthEmu}"/>
</p:presentation>`,
  );

  const presSlideRels = slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    )
    .join("\n  ");

  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presSlideRels}
</Relationships>`,
  );

  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
  );

  zip.file(
    "ppt/slideMasters/_rels/slideMaster1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
  );

  zip.file(
    "ppt/slideLayouts/slideLayout1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`,
  );

  zip.file(
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
  );

  zip.file(
    "ppt/theme/theme1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="LifeFirst">
  <a:themeElements>
    <a:clrScheme name="LifeFirst">
      <a:dk1><a:srgbClr val="0D0D0F"/></a:dk1>
      <a:lt1><a:srgbClr val="F4F4F0"/></a:lt1>
      <a:dk2><a:srgbClr val="1C1C21"/></a:dk2>
      <a:lt2><a:srgbClr val="E5E5E0"/></a:lt2>
      <a:accent1><a:srgbClr val="A99BD4"/></a:accent1>
      <a:accent2><a:srgbClr val="9CB59A"/></a:accent2>
      <a:accent3><a:srgbClr val="C9826B"/></a:accent3>
      <a:accent4><a:srgbClr val="E8C872"/></a:accent4>
      <a:accent5><a:srgbClr val="2A2438"/></a:accent5>
      <a:accent6><a:srgbClr val="1F2A20"/></a:accent6>
      <a:hlink><a:srgbClr val="A99BD4"/></a:hlink>
      <a:folHlink><a:srgbClr val="9CB59A"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="LifeFirst">
      <a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="LifeFirst">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`,
  );

  slides.forEach((s, i) => {
    zip.file(`ppt/slides/slide${i + 1}.xml`, renderSlideXml(s));
    zip.file(`ppt/slides/_rels/slide${i + 1}.xml.rels`, renderSlideRels(s.media));
  });

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

function slideYForLayout(layout: Slide["layout"], totalH: number): { titleY: number; bodyY: number } {
  if (layout === "top") return { titleY: Math.round(totalH * 0.12), bodyY: Math.round(totalH * 0.36) };
  if (layout === "bottom") return { titleY: Math.round(totalH * 0.5), bodyY: Math.round(totalH * 0.68) };
  return { titleY: Math.round(totalH * 0.3), bodyY: Math.round(totalH * 0.52) };
}

/** Build an editable 4:5 PPTX deck from a CarouselDoc (imports cleanly into Canva). */
export async function buildCarouselPptx(doc: CarouselDoc, handle: string, loadImage?: ImageLoader): Promise<Buffer> {
  const marginX = Math.round(CAROUSEL_W * 0.09);
  const contentW = CAROUSEL_W - marginX * 2;
  const built: BuiltSlide[] = [];
  let mediaSeq = 1;

  for (let i = 0; i < doc.slides.length; i++) {
    const slide = normalizeSlide(doc.slides[i]);
    const palette = BGS[slide.bg] ?? BGS.ink;
    const align = pptxAlign(slide.align);
    const bodyFace = contentFontSpec(slide.contentFont).pptxFace;
    const titleFace = highlightFontSpec(slide.highlightFont, slide.contentFont).pptxFace;
    const { titleY, bodyY } = slideYForLayout(slide.layout, CAROUSEL_H);
    const texts: TextBox[] = [];
    const images: ImageBox[] = [];
    const media: BuiltSlide["media"] = [];
    let shapeId = 2;
    let relIdx = 2;

    if (loadImage && slide.bgImage) {
      const loaded = await loadImage(slide.bgImage);
      if (loaded) {
        const rId = `rId${relIdx++}`;
        const target = `image${mediaSeq++}.${loaded.ext}`;
        media.push({ rId, target, data: loaded.data, ext: loaded.ext });
        images.push({ id: shapeId++, name: "Background Photo", rId, x: 0, y: 0, w: CAROUSEL_W, h: CAROUSEL_H });
      }
    }

    if (loadImage && slide.image) {
      const loaded = await loadImage(slide.image);
      if (loaded) {
        const rId = `rId${relIdx++}`;
        const target = `image${mediaSeq++}.${loaded.ext}`;
        media.push({ rId, target, data: loaded.data, ext: loaded.ext });
        const imgW = Math.round(contentW * 0.85);
        const imgH = Math.round(CAROUSEL_H * 0.32);
        const imgX = Math.round((CAROUSEL_W - imgW) / 2);
        const imgY = slide.layout === "bottom" ? Math.round(CAROUSEL_H * 0.12) : Math.round(CAROUSEL_H * 0.56);
        images.push({ id: shapeId++, name: "Slide Photo", rId, x: imgX, y: imgY, w: imgW, h: imgH });
      }
    }

    if (slide.title.trim()) {
      texts.push({
        id: shapeId++,
        name: "Title",
        x: marginX,
        y: titleY,
        w: contentW,
        h: Math.round(CAROUSEL_H * 0.22),
        text: slide.title,
        color: palette.text,
        fontSizePt: Math.max(20, Math.min(54, Math.round(slide.titleSize * 0.52))),
        fontFace: titleFace,
        bold: true,
        align,
      });
    }

    if (slide.body.trim()) {
      texts.push({
        id: shapeId++,
        name: "Body",
        x: marginX,
        y: bodyY,
        w: contentW,
        h: Math.round(CAROUSEL_H * 0.28),
        text: slide.body,
        color: palette.text,
        fontSizePt: 18,
        fontFace: bodyFace,
        align,
      });
    }

    const footer = `@${handle.replace(/^@/, "")}  ·  ${i + 1}/${doc.slides.length}`;
    texts.push({
      id: shapeId++,
      name: "Footer",
      x: marginX,
      y: Math.round(CAROUSEL_H * 0.91),
      w: contentW,
      h: Math.round(CAROUSEL_H * 0.05),
      text: footer,
      color: palette.accent,
      fontSizePt: 11,
      align,
    });

    built.push({ bgHex: palette.fill, texts, images, media });
  }

  return packPptx(CAROUSEL_W, CAROUSEL_H, built);
}

/** Build an editable 9:16 PPTX from a ShortVideoDoc (one Canva page per beat/quote). */
export async function buildShortPptx(doc: ShortVideoDoc, handle: string, loadImage?: ImageLoader): Promise<Buffer> {
  const palette = BGS[doc.bg] ?? BGS.ink;
  const lines = doc.lines.filter((l) => l.trim().length > 0);
  const pages = lines.length > 0 ? lines : ["(Untitled short)"];
  const marginX = Math.round(SHORT_W * 0.1);
  const contentW = SHORT_W - marginX * 2;
  const textY =
    doc.textPos === "top"
      ? Math.round(SHORT_H * 0.18)
      : doc.textPos === "bottom"
        ? Math.round(SHORT_H * 0.62)
        : Math.round(SHORT_H * 0.36);

  const bgLoaded = loadImage && doc.media?.type === "image" ? await loadImage(doc.media.url) : null;
  const align = pptxAlign(doc.textAlign ?? "left");
  const bodyFace = contentFontSpec(doc.contentFont).pptxFace;
  const titleFace = highlightFontSpec(doc.highlightFont, doc.contentFont).pptxFace;
  const built: BuiltSlide[] = [];

  pages.forEach((line, i) => {
    const texts: TextBox[] = [];
    const images: ImageBox[] = [];
    const media: BuiltSlide["media"] = [];
    let shapeId = 2;

    if (bgLoaded) {
      const rId = "rId2";
      const target = `short-bg-${i + 1}.${bgLoaded.ext}`;
      media.push({ rId, target, data: bgLoaded.data, ext: bgLoaded.ext });
      images.push({ id: shapeId++, name: "Background Image", rId, x: 0, y: 0, w: SHORT_W, h: SHORT_H });
    }

    texts.push({
      id: shapeId++,
      name: "Text",
      x: marginX,
      y: textY,
      w: contentW,
      h: Math.round(SHORT_H * 0.28),
      text: line,
      color: palette.text,
      fontSizePt: Math.max(18, Math.min(44, Math.round(doc.textSize * 0.45))),
      fontFace: i === 0 ? titleFace : bodyFace,
      bold: true,
      align,
    });

    texts.push({
      id: shapeId++,
      name: "Handle",
      x: marginX,
      y: Math.round(SHORT_H * 0.91),
      w: contentW,
      h: Math.round(SHORT_H * 0.05),
      text: `@${handle.replace(/^@/, "")}`,
      color: palette.accent,
      fontSizePt: 11,
      fontFace: bodyFace,
      align,
    });

    built.push({ bgHex: palette.fill, texts, images, media });
  });

  return packPptx(SHORT_W, SHORT_H, built);
}
