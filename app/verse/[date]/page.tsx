import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DailyVerse } from "@/components/daily-verse";
import { Site } from "@/components/site";
import { today } from "@/lib/format";
import { licensed } from "@/lib/bible";
import { siteUrl } from "@/lib/site-url";
import { isVerseDay, verseOn } from "@/lib/verse";

type Props = { params: Promise<{ date: string }>; searchParams: Promise<{ v?: string | string[] }> };

// Where a shared link leads. The picture here is what WhatsApp and Facebook show with it.
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { date } = await params;
  if (!isVerseDay(date, today())) return {};
  const day = verseOn(date), all = await licensed(day.ref), { v: asked } = await searchParams;
  const found = all.find((x) => x.short === asked) ?? all[0], v = { ref: day.ref, text: found?.text ?? day.text };
  const q = found ? `?v=${found.short}` : "";
  const title = `${v.ref}${found ? ` (${found.short})` : ""}, verse for the day`, address = `${siteUrl}/verse/${date}`;
  const images = [{ url: `${address}/wide${q}`, width: 1200, height: 630, alt: `${v.text} ${v.ref}` }];
  return { title, description: v.text, openGraph: { title, description: v.text, url: address + q, siteName: "Bethel MYF", images }, twitter: { card: "summary_large_image", title, description: v.text, images } };
}

export default async function VersePage({ params, searchParams }: Props) {
  const { date } = await params;
  const { v } = await searchParams;
  const now = today();
  if (!isVerseDay(date, now)) notFound();
  return (
    <Site>
      <div className="home"><DailyVerse date={date} h="h1" version={typeof v === "string" ? v : undefined} /></div>
      <section className="section wrap stack centre">
        <h2>Read it with us</h2>
        <p>We meet to study the Bible, pray and enjoy life together. Come as you are.</p>
        <p className="row verse-next">{date !== now && <Link href={`/verse/${now}`} className="btn">See today’s verse</Link>}<Link href="/programmes" className="btn btn-dark">See programmes</Link></p>
      </section>
    </Site>
  );
}
