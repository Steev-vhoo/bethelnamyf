import { forWhatsApp } from "@/lib/listings";
import type { Listing } from "@/lib/types";
import { Art, type Drawing } from "./art";
import { PopUp } from "./pop-up";
import { Photo } from "./society";

const DRAWN: Drawing[] = ["shell", "arcs", "chain", "triangle"];
type Shown = Pick<Listing, "id" | "name" | "about" | "price" | "place" | "phone" | "picture_id"> & { seller: string };

/** Something a member offers. It opens in full, with ways to reach them. */
export function ListingCard({ l, n }: { l: Shown; n: number }) {
  const tone = `tone-${n % 4}`;
  const picture = (alt: string) => l.picture_id ? <Photo id={l.picture_id} alt={alt} /> : <Art of={DRAWN[n % 4]} />;
  return (
    <li>
      <div className={`good-top ${tone}`}>{picture("")}{l.price && <b className="price">{l.price}</b>}</div>
      <PopUp title={l.name} id={`listing-${l.id}`}>
        <div className={`event-top ${tone}`}>{picture(`Picture for ${l.name}`)}</div>
        <div className="event-body">
          <h2 id={`listing-${l.id}`}>{l.name}</h2>
          <dl>
            <div><dt>By</dt><dd>{l.seller}</dd></div>
            {l.price && <div><dt>Price</dt><dd>{l.price}</dd></div>}
            {l.place && <div><dt>Where</dt><dd>{l.place}</dd></div>}
          </dl>
          <p className="event-more">{l.about}</p>
          <div className="row">
            <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${forWhatsApp(l.phone)}?text=${encodeURIComponent(`Hello, I saw “${l.name}” on the Bethel MYF shop page.`)}`}>Message on WhatsApp</a>
            <a className="btn btn-line" href={`tel:${l.phone.replace(/[^\d+]/g, "")}`}>Call {l.phone}</a>
          </div>
          <p className="small">You deal with {l.seller} directly. Bethel MYF doesn’t take the payment, so check what you’re getting before you pay.</p>
        </div>
      </PopUp>
      <p className="small">By {l.seller}{l.place && `, ${l.place}`}</p>
      <span className="show-cue" aria-hidden="true">See details</span>
    </li>
  );
}
