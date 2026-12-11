import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSupabaseEnabled, sbDownloadObject, sbUploadObject } from "./supabase";

const DIR = path.join(process.cwd(), "data", "uploads");
const BUCKET = "uploads";
const MAX_BYTES = 100 * 1024 * 1024;

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};
const BY_EXT = Object.fromEntries(Object.entries(TYPES).map(([t, e]) => [e, t]));

export async function saveUpload(file: File): Promise<{ url: string; type: "image" | "video" }> {
  const ext = TYPES[file.type];
  if (!ext) throw new Error("Use a JPG, PNG, WebP, GIF, MP4, WebM or MOV file.");
  if (file.size > MAX_BYTES) throw new Error("That file is over 100 MB.");
  const name = `${crypto.randomUUID()}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  if (isSupabaseEnabled()) {
    await sbUploadObject(BUCKET, name, buf, file.type);
  } else {
    await mkdir(DIR, { recursive: true });
    await writeFile(path.join(DIR, name), buf);
  }
  return { url: `/api/uploads/${name}`, type: file.type.startsWith("video/") ? "video" : "image" };
}

export async function readUpload(name: string): Promise<{ data: Buffer; type: string } | null> {
  const m = /^[0-9a-f-]{36}\.([a-z0-9]+)$/.exec(name);
  if (!m || !BY_EXT[m[1]]) return null;
  if (isSupabaseEnabled()) {
    const data = await sbDownloadObject(BUCKET, name);
    return data ? { data, type: BY_EXT[m[1]] } : null;
  }
  try {
    return { data: await readFile(path.join(DIR, name)), type: BY_EXT[m[1]] };
  } catch {
    return null;
  }
}
