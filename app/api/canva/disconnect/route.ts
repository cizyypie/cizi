import { disconnectCanva } from "@/lib/canva";
import { handle } from "@/lib/http";

export async function POST() {
  return handle(async () => {
    await disconnectCanva();
    return { ok: true };
  });
}
