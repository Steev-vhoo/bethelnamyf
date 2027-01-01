"use client";

import Link from "next/link";
import { useState } from "react";
import type { Licensed } from "@/lib/bible";
import { chapterOf } from "@/lib/verse";
import { Icon } from "./icon";
import { Share } from "./share";
import { Told } from "./told";

/** The day's verse with sharing, and a button for each version. In a card, for people signed in, it leads to the whole chapter. */
export function Versions({ reference, all, date, site, first, card }: { reference: string; all: Licensed[]; date: string; site: string; first?: string; card?: boolean }) {
  const [at, setAt] = useState(Math.max(0, all.findIndex((x) => x.short === first)));
  const v = all[at];
  const page = `/verse/${date}`, q = `?v=${v.short}`;
  const share = <Share key={v.short} icons={card} url={site + page + q} picture={`${page}/square${q}`} story={`${page}/story${q}`} name={`bethel-myf-verse-${date}-${v.short.toLowerCase()}`} text={`“${v.text}” ${reference} (${v.short})`} />;
  return (
    <>
    <figure>
      <Told token={v.token} />
      {all.length > 1 && (
        <div className="row versions" role="group" aria-label="Bible version">
          {all.map((x, i) => <button key={x.short} type="button" aria-pressed={i === at} aria-label={x.name} onClick={() => setAt(i)}>{x.short}</button>)}
        </div>
      )}
      <blockquote className={v.text.length > 150 ? "verse-long" : undefined}>{v.text}</blockquote>
      <figcaption>{card ? <a href="/scripture"><b>{reference} ({v.short})</b></a> : <><b>{reference} ({v.short})</b><a href="/scripture" className="small-print" aria-label={`${v.name}, copyright notice`} title="Copyright notice"><Icon of="info" /></a></>}</figcaption>
    </figure>
    {card ? <div className="row verse-acts"><Link href={`${page}/chapter${q}`} className="btn">Read {chapterOf(reference)}</Link>{share}</div> : share}
    </>
  );
}
