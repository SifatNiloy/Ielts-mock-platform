import { readRecording } from "@/lib/server/db";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string; file: string }> }) {
  try {
    const { id, file } = await ctx.params;
    const buf = await readRecording(id, file);
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": "audio/wav", "Content-Length": String(buf.length) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
