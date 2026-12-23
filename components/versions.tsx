"use client";

import Link from "next/link";
import { useState } from "react";
import type { Licensed } from "@/lib/bible";
import { chapterOf } from "@/lib/verse";
import { Share } from "./share";
import { Told } from "./told";

/** The day's verse with sharing, and a button for each version. In a card, for people signed in, it leads to the whole chapter. */
export function Versions({ reference, all, date, site, first, card }: { reference: string; all: Licensed[]; date: string; site: string; first?: string; card?: boolean }) {
  const [at, setAt] = useState(Math.max(0, all.findIndex((x) => x.short === first)));
  const v = all[at];
  const page = `/verse/${date}`, q = `?v=${v.short}`;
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
      <figcaption><b>{reference} ({v.short})</b> <a href="/scripture">{v.name}®, copyright</a></figcaption>
    </figure>
    {card ? (
      <p className="row"><Link href={`${page}/chapter${q}`} className="btn">Read {chapterOf(reference)}</Link><Link href={page + q} className="btn btn-white">Share or download</Link></p>
    ) : <Share key={v.short} url={site + page + q} picture={`${page}/square${q}`} story={`${page}/story${q}`} name={`bethel-myf-verse-${date}-${v.short.toLowerCase()}`} text={`“${v.text}” ${reference} (${v.short})`} />}
    </>
  );
}
