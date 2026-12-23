import { licensed } from "@/lib/bible";
import { longDate } from "@/lib/format";
import { siteUrl } from "@/lib/site-url";
import { verseOn } from "@/lib/verse";
import { Art } from "./art";
import { Share } from "./share";
import { Versions } from "./versions";

export async function DailyVerse({ date, h: H = "h2" }: { date: string; h?: "h1" | "h2" }) {
  const v = verseOn(date);
  const all = await licensed(v.ref);
  const page = `/verse/${date}`;
  return (
    <section className="section blue verse" id="verse">
      <Art of="arcs" />
      <div className="wrap stack">
        <div><H>Verse for the day</H><p>{longDate(date)}</p></div>
        {all.length ? <Versions reference={v.ref} all={all} /> : <figure><blockquote className={v.text.length > 150 ? "verse-long" : undefined}>{v.text}</blockquote><figcaption><b>{v.ref}</b> King James Version</figcaption></figure>}
        <Share url={siteUrl + page} picture={`${page}/square`} story={`${page}/story`} name={`bethel-myf-verse-${date}`} text={`“${v.text}” ${v.ref} (KJV)`} />
        {all.length > 0 && <p className="small">Pictures and shared text use the King James Version.</p>}
      </div>
    </section>
  );
}
