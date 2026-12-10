import { readUpload } from "@/lib/uploads";

/** GET /api/uploads/<name> → the uploaded file. */
export async function GET(_request: Request, ctx: RouteContext<"/api/uploads/[name]">) {
  const { name } = await ctx.params;
  const file = await readUpload(name);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: { "Content-Type": file.type, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
