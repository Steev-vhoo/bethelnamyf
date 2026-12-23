"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { Licensed } from "@/lib/bible";

type Fums = { fums?: (...a: unknown[]) => void; fumsData?: unknown[] };

/** The day's verse with a button for each version. API.Bible asks to be told each time one is shown. */
export function Versions({ reference, all }: { reference: string; all: Licensed[] }) {
  const [at, setAt] = useState(0);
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
  return (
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
  );
}
