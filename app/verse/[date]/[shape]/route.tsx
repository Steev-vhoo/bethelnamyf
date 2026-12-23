import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { VERSIONS, licensed } from "@/lib/bible";
import { longDate, today } from "@/lib/format";
import { siteUrl } from "@/lib/site-url";
import { SHAPES, isVerseDay, verseOn, type Shape } from "@/lib/verse";

const [bold, medium, badge] = await Promise.all([
  readFile(join(process.cwd(), "assets/Montserrat-ExtraBold.ttf")),
  readFile(join(process.cwd(), "assets/Montserrat-SemiBold.ttf")),
  readFile(join(process.cwd(), "public/logos/myf.png")),
]);
const logo = `data:image/png;base64,${badge.toString("base64")}`;
const RINGS = [["#fdf500", 1], ["#251a69", 0.86], ["#f5ae1c", 0.76], ["#251a69", 0.62], ["#005d99", 0.52], ["#251a69", 0.38], ["#fdf500", 0.28]] as const;

/** Today's verse as a picture to download or share. */
export async function GET(request: Request, { params }: { params: Promise<{ date: string; shape: string }> }) {
  const { date, shape } = await params;
  if (!isVerseDay(date, today()) || !Object.hasOwn(SHAPES, shape)) return new Response("Not found", { status: 404 });
  const [width, height] = SHAPES[shape as Shape];
  const day = verseOn(date);
  const asked = VERSIONS.find((x) => x.short === new URL(request.url).searchParams.get("v"));
  const found = asked && (await licensed(day.ref)).find((x) => x.short === asked.short);
  const v = { ref: day.ref, text: found?.text ?? day.text, short: found?.short ?? "KJV" };
  const wide = shape === "wide", story = shape === "story";
  const n = v.text.length;
  const size = Math.round((n < 70 ? 84 : n < 110 ? 72 : n < 160 ? 60 : n < 220 ? 52 : 45) * (wide ? 0.68 : story ? 1.1 : 1));
  const pad = wide ? 60 : 84, ring = wide ? 420 : story ? 860 : 560;
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: `${story ? 220 : pad}px ${pad}px ${story ? 240 : pad}px`, background: "#251a69", color: "#fff", fontFamily: "Montserrat", fontWeight: 600 }}>
        {RINGS.map(([c, r]) => <div key={r} style={{ position: "absolute", right: -(ring * r) / 2, top: -(ring * r) / 2, width: ring * r, height: ring * r, borderRadius: ring, background: c }} />)}
        <div style={{ display: "flex", flexDirection: "column", fontSize: wide ? 26 : 34 }}>
          <span style={{ color: "#fdf500", fontWeight: 800 }}>Verse for the day</span>
          <span>{longDate(date)}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: size, fontWeight: 800, lineHeight: 1.22, letterSpacing: "-0.01em" }}>{v.text}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: wide ? 20 : 36, fontSize: wide ? 32 : 44 }}>
            <span style={{ color: "#fdf500", fontWeight: 800 }}>{v.ref}</span><span style={{ marginLeft: 18, fontSize: wide ? 22 : 28 }}>{v.short}</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: wide ? 22 : 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="" width={wide ? 64 : 92} height={wide ? 64 : 92} />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 20 }}><span style={{ fontWeight: 800 }}>Bethel Methodist Youth Fellowship</span><span>{siteUrl.replace(/^https?:\/\//, "")}</span></div>
        </div>
        {found && <div style={{ position: "absolute", left: pad, right: pad, bottom: story ? 170 : wide ? 22 : 34, fontSize: wide ? 15 : 19 }}>{asked!.notice}</div>}
      </div>
    ),
    {
      width, height,
      fonts: [{ name: "Montserrat", data: bold, weight: 800, style: "normal" }, { name: "Montserrat", data: medium, weight: 600, style: "normal" }],
      headers: { "cache-control": found ? "public, max-age=86400, s-maxage=604800" : asked ? "public, max-age=300" : "public, max-age=86400, s-maxage=31536000" },
    },
  );
}
