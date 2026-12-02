import { readAudio } from "@/lib/server/db";
import type { Ctx } from "@/lib/server/http";

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9]+$/.test(id)) return new Response("Bad id", { status: 400 });
  const buf = await readAudio(id);
  if (!buf) return new Response("Not found", { status: 404 });
  const range = req.headers.get("range");
  const headers = { "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=86400" };
  if (range) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    const start = m?.[1] ? Number(m[1]) : 0;
    const end = m?.[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
    const chunk = buf.subarray(start, end + 1);
    return new Response(new Uint8Array(chunk), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${buf.length}`, "Content-Length": String(chunk.length) },
    });
  }
  return new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Length": String(buf.length) } });
}
