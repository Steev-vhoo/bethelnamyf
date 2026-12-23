import type { ReactNode } from "react";
import { tileParts, when } from "@/lib/format";
import type { Programme } from "@/lib/types";
import { Art, type Drawing } from "./art";
import { Photo } from "./society";

const DRAWN: Drawing[] = ["arcs", "shell", "triangle", "chain"];

/** A coloured programme card. n picks the colour and drawing; children is the reply button. */
export function ShowCard({ p, n, children }: { p: Programme; n: number; children: ReactNode }) {
  const t = tileParts(p.held_on);
  return (
    <li className={`tone-${n % 4}`}>
      <div className="show-top">
        {p.picture_id ? <Photo id={p.picture_id} alt="" /> : <Art of={DRAWN[n % 4]} />}
        <p className="show-date"><span>{t.day}</span><b>{t.n}</b><span>{t.month}</span></p>
      </div>
      <h3>{p.title}</h3>
      {p.summary && <p>{p.summary}</p>}
      <p className="small show-when"><b>{[when(p), p.venue].filter(Boolean).join(", ")}</b></p>
      {children}
    </li>
  );
}
