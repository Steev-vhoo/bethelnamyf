import { licensed } from "@/lib/bible";
import { longDate } from "@/lib/format";
import { siteUrl } from "@/lib/site-url";
import { verseOn } from "@/lib/verse";
import { Art } from "./art";
import { Share } from "./share";
import { Versions } from "./versions";

export async function DailyVerse({ date, h: H = "h2", version }: { date: string; h?: "h1" | "h2"; version?: string }) {
  const v = verseOn(date);
  const all = await licensed(v.ref);
  const page = `/verse/${date}`;
  return (
    <section className="section blue verse" id="verse">
      <Art of="arcs" />
      <div className="wrap stack">
        <div><H>Verse for the day</H><p>{longDate(date)}</p></div>
        {all.length ? <Versions reference={v.ref} all={all} date={date} site={siteUrl} first={version} /> : (
          <>
            <figure><blockquote className={v.text.length > 150 ? "verse-long" : undefined}>{v.text}</blockquote><figcaption><b>{v.ref}</b> King James Version</figcaption></figure>
            <Share url={siteUrl + page} picture={`${page}/square`} story={`${page}/story`} name={`bethel-myf-verse-${date}`} text={`“${v.text}” ${v.ref} (KJV)`} />
          </>
        )}
      </div>
    </section>
  );
}

/** The same verse as a card, for My area and the executive area. */
export async function VerseCard({ date }: { date: string }) {
  const v = verseOn(date);
  const all = await licensed(v.ref);
  return (
    <div className="card blue verse-card" id="verse">
      <h2>Verse for the day</h2>
      {all.length ? <Versions reference={v.ref} all={all} date={date} site={siteUrl} card /> : (
        <>
          <figure><blockquote>{v.text}</blockquote><figcaption><b>{v.ref} (KJV)</b></figcaption></figure>
          <div className="row verse-acts"><Share icons url={`${siteUrl}/verse/${date}`} picture={`/verse/${date}/square`} story={`/verse/${date}/story`} name={`bethel-myf-verse-${date}`} text={`“${v.text}” ${v.ref} (KJV)`} /></div>
        </>
      )}
    </div>
  );
}
