import "server-only";
import { generateJson } from "./gemini";
import { findViolations, scrub } from "./guard";

/**
 * generateJson + the creator guard: if the output names an inspiration creator or copies one of
 * their lines, ask once more in different words; if it still does, cut the offending parts.
 */
export async function generateGuarded<T>(args: { system: string; prompt: string; schema: object }): Promise<T> {
  const first = await generateJson<T>(args);
  const issues = findViolations(first);
  if (!issues.length) return first;

  const note = issues
    .map((v) => (v.kind === "mention" ? `it named or tagged "${v.match}"` : `it reused the phrase "${v.match}"`))
    .join("; ");
  const second = await generateJson<T>({
    ...args,
    prompt: `${args.prompt}\n\nYour previous answer broke the rules: ${note}. Write everything again in the creator's own words. Never name, tag or quote any other creator, influencer or brand.`,
  });
  return findViolations(second).length ? scrub(second) : second;
}
