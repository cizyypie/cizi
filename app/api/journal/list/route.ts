import { connection } from "next/server";
import { handle } from "@/lib/http";
import { WORD_TARGET, countWords, jakartaDate } from "@/lib/logic";
import { journalUpdatedAt, listJournalDates, readJournal, readJournalMeta, readSeeds } from "@/lib/store";

/** GET /api/journal/list → every saved page, newest first, with word count, last edit and whether it's done. */
export async function GET() {
  await connection();
  return handle(async () => {
    const [dates, meta] = await Promise.all([listJournalDates(), readJournalMeta()]);
    const today = jakartaDate();
    const entries = await Promise.all(
      dates.map(async (date) => {
        const [text, seeds, updatedAt] = await Promise.all([readJournal(date), readSeeds(date), journalUpdatedAt(date)]);
        const words = countWords(text);
        const day = meta.done[date] ?? {};
        return {
          date,
          words,
          done: Boolean(day.words || day.timer || words >= WORD_TARGET),
          seeds: seeds?.length ?? 0,
          seedList: seeds ?? [],
          updatedAt,
          preview: text.replace(/\s+/g, " ").trim().slice(0, 140),
        };
      }),
    );
    return { today, entries: entries.filter((e) => e.words > 0 || e.date === today) };
  });
}
