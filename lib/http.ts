import "server-only";
import { AiError } from "./gemini";

/** Runs a route body and turns any thrown error into a JSON `{ error, code }` response. */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await fn());
  } catch (err) {
    if (err instanceof AiError) {
      const status = { RATE_LIMIT: 429, BUSY: 503, NO_KEY: 400, BAD_OUTPUT: 502, API: 502 }[err.code];
      return Response.json({ error: err.message, code: err.code }, { status });
    }
    console.error(err);
    return Response.json({ error: err instanceof Error ? err.message : "Something went wrong" }, { status: 500 });
  }
}
