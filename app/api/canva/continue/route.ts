import { importPptxToCanva } from "@/lib/canva";
import { handle } from "@/lib/http";
import { buildCarouselPptx, buildShortPptx, type LoadedImage } from "@/lib/pptx";
import { cardTitle } from "@/lib/progress";
import { readCards, readSettings, writeCards } from "@/lib/store";
import { readUpload } from "@/lib/uploads";

async function loadLocalImage(url: string): Promise<LoadedImage | null> {
  const m = /^\/api\/uploads\/([0-9a-f-]{36}\.([a-z0-9]+))$/.exec(url);
  if (!m) return null;
  const uploaded = await readUpload(m[1]);
  if (!uploaded || !uploaded.type.startsWith("image/")) return null;
  return { data: uploaded.data, ext: m[2] };
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await request.json()) as {
      cardId?: string;
      kind?: "carousel" | "short";
      forceNew?: boolean;
    };
    const { cardId, kind, forceNew } = body;
    if (!cardId || (kind !== "carousel" && kind !== "short")) {
      throw new Error("Expected cardId and kind ('carousel' | 'short').");
    }

    const [cards, settings] = await Promise.all([readCards(), readSettings()]);
    const card = cards.find((c) => c.id === cardId);
    if (!card) throw new Error("Card not found.");

    const existing = card.canva?.[kind];
    if (existing && !forceNew) {
      return { designId: existing.designId, editUrl: existing.editUrl, card, reused: true };
    }

    let pptx: Buffer;
    if (kind === "carousel") {
      if (!card.carousel) throw new Error("This card has no carousel slides yet.");
      pptx = await buildCarouselPptx(card.carousel, settings.handle, loadLocalImage);
    } else {
      if (!card.short) throw new Error("This card has no short video yet.");
      pptx = await buildShortPptx(card.short, settings.handle, loadLocalImage);
    }

    const title = cardTitle(card);
    const imported = await importPptxToCanva(title, pptx);
    const link = {
      designId: imported.designId,
      editUrl: imported.editUrl,
      syncedAt: new Date().toISOString(),
    };
    const updatedCard = {
      ...card,
      canva: { ...card.canva, [kind]: link },
      updatedAt: new Date().toISOString(),
    };
    await writeCards(cards.map((c) => (c.id === card.id ? updatedCard : c)));

    return { designId: link.designId, editUrl: link.editUrl, card: updatedCard, reused: false };
  });
}
