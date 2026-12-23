"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { Licensed } from "@/lib/bible";
import { Share } from "./share";

type Fums = { fums?: (...a: unknown[]) => void; fumsData?: unknown[] };

/** The day's verse with sharing, and a button for each version. API.Bible asks to be told each time one is shown. */
export function Versions({ reference, all, date, site, first }: { reference: string; all: Licensed[]; date: string; site: string; first?: string }) {
  const [at, setAt] = useState(Math.max(0, all.findIndex((x) => x.short === first)));
  const told = useRef(new Set<string>());
  const v = all[at];
  useEffect(() => {
    if (!v.token || told.current.has(v.token)) return;
    told.current.add(v.token);
    const w = window as Fums;
    // Waits in a list until their script has loaded.
    w.fumsData ??= [];
    w.fums ??= (...a) => { w.fumsData!.push(a); };
    w.fums("trackView", v.token);
  }, [v.token]);
  const page = `/verse/${date}`, q = `?v=${v.short}`;
  return (
    <>
    <figure>
      <Script src="https://pkg.api.bible/fumsV3.min.js" strategy="lazyOnload" />
      {all.length > 1 && (
        <div className="row versions" role="group" aria-label="Bible version">
          {all.map((x, i) => <button key={x.short} type="button" aria-pressed={i === at} aria-label={x.name} onClick={() => setAt(i)}>{x.short}</button>)}
        </div>
      )}
      <blockquote className={v.text.length > 150 ? "verse-long" : undefined}>{v.text}</blockquote>
      <figcaption><b>{reference} ({v.short})</b> <a href="/scripture">{v.name}®, copyright</a></figcaption>
    </figure>
    <Share key={v.short} url={site + page + q} picture={`${page}/square${q}`} story={`${page}/story${q}`} name={`bethel-myf-verse-${date}-${v.short.toLowerCase()}`} text={`“${v.text}” ${reference} (${v.short})`} />
    </>
  );
}
