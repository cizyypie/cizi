import { connection } from "next/server";
import { handle } from "@/lib/http";
import { readCards, writeCards } from "@/lib/store";
import type { Card } from "@/lib/types";

export async function GET() {
  await connection();
  return handle(readCards);
}

/** PUT /api/board with the full card list (the board is small; the client sends it whole). */
export async function PUT(request: Request) {
  return handle(async () => {
    const cards = (await request.json()) as Card[];
    if (!Array.isArray(cards)) throw new Error("Expected a list of cards");
    await writeCards(cards);
    return cards;
  });
}
