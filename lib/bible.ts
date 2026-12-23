import "server-only";
import { passageId, verseIds, withoutLabel } from "./verse";

// NKJV and NIV come from API.Bible, whose terms shape this file:
// the text is shown exactly as sent, with its notice, and fetched again at least
// every 30 days (here, every 7). The fellowship has written permission to put it
// in pictures and shared words.
const API = "https://rest.api.bible/v1";
const WEEK = 7 * 86_400;

export const VERSIONS = [
  { short: "NKJV", name: "New King James Version", owner: "https://www.harpercollinschristian.com", notice: "New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved." },
  { short: "NIV", name: "New International Version", owner: "https://www.biblica.com", notice: "New International Version® NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission. All rights reserved worldwide." },
] as const;

type Edition = { id: string; name: string; abbreviation: string; abbreviationLocal?: string; copyright?: string };
type Passage = { data: { content: string; copyright?: string }; meta?: { fumsToken?: string } };
export type Licensed = { short: string; name: string; text: string; token: string };

async function ask<T>(path: string): Promise<T | null> {
  const key = process.env.API_BIBLE_KEY;
  if (!key) return null;
  try {
    const r = await fetch(API + path, { headers: { "api-key": key }, next: { revalidate: WEEK }, signal: AbortSignal.timeout(4000) });
    if (r.ok) return (await r.json()) as T;
    console.error("API.Bible answered", r.status, path);
  } catch (e) {
    console.error("API.Bible did not answer", (e as Error).name, path);
  }
  return null;
}

/** The editions this site's account may use. NIV is listed as NIV or by year, such as NIV11. */
export async function editions() {
  const all = (await ask<{ data: Edition[] }>("/bibles?language=eng&include-full-details=true"))?.data ?? [];
  return VERSIONS.flatMap((v) => {
    const is = (e: Edition) => [e.abbreviationLocal, e.abbreviation].some((a) => a && new RegExp(`^(eng)?${v.short}(\\d{2,4})?$`, "i").test(a));
    const e = all.find(is);
    return e ? [{ ...v, id: e.id, copyright: e.copyright?.trim() }] : [];
  });
}

/** A piece of a chapter: text, or a tag such as a paragraph or a verse number, with more pieces inside. */
export type Piece = { type: string; name?: string; text?: string; attrs?: { style?: string; number?: string; verseId?: string }; items?: Piece[] };

/** The whole chapter a verse is from. */
export async function chapter(ref: string, short: string) {
  const all = await editions();
  const e = all.find((x) => x.short === short) ?? all[0];
  if (!e) return null;
  const c = await ask<{ data: { content: Piece[] }; meta?: { fumsToken?: string } }>(`/bibles/${e.id}/chapters/${verseIds(ref)[0].split(".", 2).join(".")}?content-type=json`);
  return c?.data.content.length ? { short: e.short, name: e.name, content: c.data.content, token: c.meta?.fumsToken ?? "", versions: all.map((x) => x.short) } : null;
}

/** The same verse in each licensed version. Empty when there is no key or the service is down. */
export async function licensed(ref: string): Promise<Licensed[]> {
  const found = await Promise.all((await editions()).map(async (e) => {
    const p = await ask<Passage>(`/bibles/${e.id}/passages/${passageId(ref)}?content-type=text&include-verse-numbers=false&include-titles=false`);
    const text = p && withoutLabel(p.data.content.replace(/\s+/g, " ").trim());
    return text ? { short: e.short, name: e.name, text, token: p?.meta?.fumsToken ?? "" } : null;
  }));
  return found.filter((x) => x !== null);
}
