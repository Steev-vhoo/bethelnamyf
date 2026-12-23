import { publicRows } from "@/lib/db";
import { isId } from "@/lib/format";

// Kept for an hour only, so a photo that is taken down soon disappears.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [photo] = isId(id) ? await publicRows<{ data: Buffer }>("select data from pictures where id = $1", [id]) : [];
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=3600, s-maxage=3600" } });
}
