"use client";

import Script from "next/script";
import { useEffect } from "react";

type Fums = { fums?: (...a: unknown[]) => void; fumsData?: unknown[] };
const told = new Set<string>();

/** Tells API.Bible that a text was shown, as they ask. Give it the text's own token. */
export function Told({ token }: { token: string }) {
  useEffect(() => {
    // Once for each page the text is shown on.
    const once = location.pathname + token;
    if (!token || told.has(once)) return;
    told.add(once);
    const w = window as Fums;
    // Waits in a list until their script has loaded.
    w.fumsData ??= [];
    w.fums ??= (...a) => { w.fumsData!.push(a); };
    w.fums("trackView", token);
  }, [token]);
  return <Script src="https://pkg.api.bible/fumsV3.min.js" strategy="lazyOnload" />;
}
