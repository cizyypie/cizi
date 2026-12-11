import { connection } from "next/server";
import { handle } from "@/lib/http";
import { WORD_TARGET, countWords, jakartaDate, sevenDayTracker } from "@/lib/logic";
import { readJournal, readJournalMeta, writeJournal, writeJournalMeta } from "@/lib/store";

/** GET /api/journal[?date=YYYY-MM-DD] → that day's entry (default today, Jakarta date) and the 7-day tracker. */
export async function GET(request: Request) {
  await connection();
  return handle(async () => {
    const today = jakartaDate();
    const date = new URL(request.url).searchParams.get("date") || today;
    const [text, meta] = await Promise.all([readJournal(date), readJournalMeta()]);
    return { today, date, text, tracker: sevenDayTracker(meta, today) };
  });
}

/** PUT /api/journal { date, text?, timerDone? } → saves the entry and marks the day in the tracker. */
export async function PUT(request: Request) {
  return handle(async () => {
    const body = (await request.json()) as { date: string; text?: string; timerDone?: boolean };
    const meta = await readJournalMeta();
    const day = (meta.done[body.date] ??= {});
    if (typeof body.text === "string") {
      await writeJournal(body.date, body.text);
      if (countWords(body.text) >= WORD_TARGET) day.words = true;
    }
    if (body.timerDone) day.timer = true;
    await writeJournalMeta(meta);
    return { tracker: sevenDayTracker(meta, jakartaDate()) };
  });
}
