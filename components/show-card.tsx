import type { ReactNode } from "react";
import { longDate, tileParts, weekday, when } from "@/lib/format";
import type { Programme } from "@/lib/types";
import { Art, type Drawing } from "./art";
import { Icon } from "./icon";
import { PopUp } from "./pop-up";
import { Photo } from "./society";

const DRAWN: Drawing[] = ["arcs", "shell", "triangle", "chain"];

/** A coloured programme card that opens the full picture and details. n picks the colour and drawing; children is the reply button. */
export function ShowCard({ p, n, children }: { p: Programme; n: number; children: ReactNode }) {
  const t = tileParts(p.held_on);
  return (
    <li className={`tone-${n % 4}`}>
      <div className="show-top">
        {p.picture_id ? <Photo id={p.picture_id} alt="" /> : <Art of={DRAWN[n % 4]} />}
        <p className="show-date"><span>{t.day}</span><b>{t.n}</b><span>{t.month}</span></p>
      </div>
      <PopUp title={p.title} id={`event-${p.id}`}>
        <div className={`event-top tone-${n % 4}`}>{p.picture_id ? <Photo id={p.picture_id} alt={`Picture for ${p.title}`} /> : <Art of={DRAWN[n % 4]} />}</div>
        <div className="event-body">
          <h2 id={`event-${p.id}`}>{p.title}</h2>
          <dl>
            <div><dt>Date</dt><dd>{weekday(p.held_on)}, {longDate(p.held_on)}</dd></div>
            <div><dt>Time</dt><dd>{when(p)}</dd></div>
            <div><dt>Venue</dt><dd>{p.venue ?? "To be announced"}</dd></div>
          </dl>
          {p.summary && <p>{p.summary}</p>}
          {p.details && <p className="event-more">{p.details}</p>}
          {children}
        </div>
      </PopUp>
      {p.summary && <p>{p.summary}</p>}
      <p className="facts show-when">{when(p) && <span><Icon of="clock" />{when(p)}</span>}{p.venue && <span><Icon of="pin" />{p.venue}</span>}</p>
      <div className="show-foot">{children}<span className="show-cue" aria-hidden="true">Details<Icon of="next" /></span></div>
    </li>
  );
}
