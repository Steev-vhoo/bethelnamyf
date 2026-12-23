import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Site } from "@/components/site";
import { Told } from "@/components/told";
import { chapter, type Piece } from "@/lib/bible";
import { today } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { chapterOf, isVerseDay, verseIds, verseOn } from "@/lib/verse";

export const metadata = { title: "Read the chapter" };

/** Words, verse numbers and the day's verse marked. Only text is taken from the service, never its HTML. */
function words(pieces: Piece[] = [], marked: string[]): ReactNode {
  return pieces.map((p, i) => {
    if (p.type === "text") return p.attrs?.verseId && marked.includes(p.attrs.verseId) ? <mark key={i}>{p.text}</mark> : p.text;
    if (p.name === "verse") return <sup key={i}>{p.attrs?.number}</sup>;
    const inside = words(p.items, marked), style = p.attrs?.style;
    return style === "nd" || style === "sc" ? <span key={i} className="lord">{inside}</span> : style === "it" || style === "add" ? <i key={i}>{inside}</i> : <span key={i}>{inside}</span>;
  });
}

function Block({ piece, marked }: { piece: Piece; marked: string[] }) {
  const style = piece.attrs?.style ?? "p", inside = words(piece.items, marked);
  if (style === "cl") return null; // "Psalm 121" again, under the title.
  if (style === "b") return <div className="gap" />;
  if (/^(s|ms|qa)\d?$/.test(style)) return <h2>{inside}</h2>;
  if (/^(d|r|mr|sr|sp|qs|qr)$/.test(style)) return <p className="note">{inside}</p>;
  const line = /^(?:q|qm|li|pi)(\d?)$/.exec(style);
  return <p className={line ? `line line-${line[1] || 1}` : undefined}>{inside}</p>;
}

/** The day's verse in its whole chapter, for members. */
export default async function Chapter({ params, searchParams }: { params: Promise<{ date: string }>; searchParams: Promise<{ v?: string | string[] }> }) {
  const me = await requireUser();
  if (!me.approved) redirect("/member");
  const [{ date }, { v }] = await Promise.all([params, searchParams]);
  if (!isVerseDay(date, today())) notFound();
  const { ref } = verseOn(date);
  const c = await chapter(ref, typeof v === "string" ? v : "");
  return (
    <Site>
      <article className="section wrap stack">
        <p className="row"><Link href="/member" className="textlink">My area</Link>{me.executive && <Link href="/office" className="textlink">Executive area</Link>}</p>
        <h1>{chapterOf(ref)}</h1>
        {c ? (
          <>
            <Told token={c.token} />
            <nav className="row chapter-versions" aria-label="Bible version">{c.versions.map((s) => <Link key={s} href={`/verse/${date}/chapter?v=${s}`} aria-current={s === c.short ? "page" : undefined} scroll={false}>{s}</Link>)}</nav>
            <div className="chapter">{c.content.map((p, i) => <Block key={i} piece={p} marked={verseIds(ref)} />)}</div>
            <p><b>{chapterOf(ref)} ({c.short})</b> <Link href="/scripture" className="textlink">{c.name}®, copyright</Link></p>
          </>
        ) : <p>The chapter can’t be shown right now. Please try again later, or read {ref} in your own Bible.</p>}
        <p><Link href={`/verse/${date}${c ? `?v=${c.short}` : ""}`} className="btn">Share the verse</Link></p>
      </article>
    </Site>
  );
}
