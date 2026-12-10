import "server-only";
import { GoogleGenAI } from "@google/genai";
import { AllModelsFailed, withModelFallback } from "./retry";

export class AiError extends Error {
  constructor(
    public code: "NO_KEY" | "RATE_LIMIT" | "BUSY" | "BAD_OUTPUT" | "API",
    message: string,
  ) {
    super(message);
  }
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AiError("NO_KEY", "Add GEMINI_API_KEY to .env.local, then restart `npm run dev`.");
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

/** Main model first; the lighter model takes over when the main one stays busy or hits its free limit. */
function models(): string[] {
  const main = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const fallback = process.env.GEMINI_FALLBACK_MODEL || "gemini-flash-lite-latest";
  return main === fallback ? [main] : [main, fallback];
}

export async function generateJson<T>(args: { system: string; prompt: string; schema: object }): Promise<T> {
  const ai = getClient();
  let text: string | undefined;
  try {
    text = await withModelFallback(models(), async (model) => {
      const res = await ai.models.generateContent({
        model,
        contents: args.prompt,
        config: {
          systemInstruction: args.system,
          responseMimeType: "application/json",
          responseJsonSchema: args.schema,
        },
      });
      return res.text;
    });
  } catch (err) {
    if (err instanceof AllModelsFailed) {
      if (err.kind === "busy") throw new AiError("BUSY", "Gemini is busy right now. Try again in a minute.");
      if (err.kind === "rate-limit") {
        throw new AiError("RATE_LIMIT", "Gemini's free limit is used up for now. Wait a minute and try again.");
      }
      throw new AiError("API", `Gemini error: ${err.message}`);
    }
    throw err;
  }
  try {
    return JSON.parse(text ?? "") as T;
  } catch {
    throw new AiError("BAD_OUTPUT", "Gemini sent back something unreadable. Try Regenerate.");
  }
}
