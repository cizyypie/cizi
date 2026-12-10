import { handle } from "@/lib/http";
import { saveUpload } from "@/lib/uploads";

/** POST /api/uploads (multipart, field "file") → { url, type }. Images and videos stay in data/uploads. */
export async function POST(request: Request) {
  return handle(async () => {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("No file received.");
    return saveUpload(file);
  });
}
