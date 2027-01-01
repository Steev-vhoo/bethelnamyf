"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { BrandIcon } from "./brand-icon";
import { Icon } from "./icon";

const never = () => () => {};
const canShare = () => typeof navigator !== "undefined" && "share" in navigator;

/** Buttons to pass the verse on. Phones open their own share list, with the picture attached. */
export function Share({ url, picture, story, name, text, icons }: { url: string; picture: string; story: string; name: string; text: string; icons?: boolean }) {
  const phone = useSyncExternalStore(never, canShare, () => false);
  const [note, setNote] = useState("");
  const file = useRef<Promise<File> | null>(null);
  // Fetched as the finger comes down, because some phones allow sharing only straight after a tap.
  const ready = () => (file.current ??= fetch(picture).then(async (r) => {
    if (!r.ok) throw new Error("No picture");
    return new File([await r.blob()], `${name}.png`, { type: "image/png" });
  }));
  const share = async () => {
    const words = { title: "Verse for the day", text: `${text}\n${url}` };
    try {
      const files = await ready().then((f) => [f], () => { file.current = null; return []; });
      await navigator.share(files.length && navigator.canShare?.({ files }) ? { ...words, files } : words);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("That didn’t open. Download the picture and share it from your photos.");
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${text}\n${url}`); setNote("Copied."); } catch { setNote("Your browser didn’t allow copying."); }
  };
  const q = encodeURIComponent;
  const early = () => { ready().catch(() => { file.current = null; }); };
  // On a card: two icons. A computer without its own share list goes to the page that has every way to share.
  if (icons) return (
    <>
      {phone ? <button type="button" className="verse-icon" aria-label="Share the verse" title="Share" onPointerDown={early} onClick={share}><Icon of="share" /></button>
        : <a href={url} className="verse-icon" aria-label="Share the verse" title="Share"><Icon of="share" /></a>}
      <a href={picture} download={`${name}.png`} className="verse-icon" aria-label="Download the verse as a picture" title="Download"><Icon of="download" /></a>
      <span role="status" className="small verse-note">{note}</span>
    </>
  );
  return (
    <div className="share">
      <div className="share-links">
        {phone && <button type="button" onPointerDown={early} onClick={share}><i><Icon of="share" /></i>Share</button>}
        <a href={picture} download={`${name}.png`} aria-label="Download picture"><i><Icon of="download" /></i>Picture</a>
        <a href={story} download={`${name}-status.png`} aria-label="Download for status"><i><Icon of="phone-down" /></i>Status</a>
        <a href={`https://wa.me/?text=${q(`${text}\n${url}`)}`} target="_blank" rel="noopener noreferrer"><i><BrandIcon of="whatsapp" /></i>WhatsApp</a>
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${q(url)}`} target="_blank" rel="noopener noreferrer"><i><BrandIcon of="facebook" /></i>Facebook</a>
        <a href={`https://twitter.com/intent/tweet?text=${q(text)}&url=${q(url)}`} target="_blank" rel="noopener noreferrer"><i><BrandIcon of="x" /></i>X</a>
        <button type="button" onClick={copy} aria-label="Copy the verse"><i><Icon of="copy" /></i>Copy</button>
      </div>
      <p role="status" className="small">{note}</p>
    </div>
  );
}
