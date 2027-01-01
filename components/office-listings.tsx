import { Icon } from "./icon";
import { officeSaveListing, removeListing, reviewListing } from "@/app/actions";
import { longDate } from "@/lib/format";
import { KINDS } from "@/lib/listings";
import type { Listing } from "@/lib/types";
import { ListingFields } from "./listing-fields";
import { Photo } from "./society";
import { Empty, Field, Hidden } from "./ui";

export type Row = Listing & { seller: string };
export type Seller = { id: string; name: string };
const AGREE = "They’ve agreed to show their name, this number and the picture to anyone on the site";
const WORDS = {
  item: { title: "Items members sell", add: "Add an item for a member" },
  business: { title: "Businesses", add: "Add a business" },
  service: { title: "Services", add: "Add a service" },
};

function Line({ l, own }: { l: Row; own: boolean }) {
  return (
    <li>
      {l.picture_id && <a href={`/photo/${l.picture_id}`} target="_blank" rel="noopener" aria-label={`Open the picture for ${l.name}`}><Photo id={l.picture_id} alt="" className="round squared" /></a>}
      <div className="grow">
        <h3>{l.name}</h3>
        <p className="muted small">{[l.seller, l.price, l.place, l.phone, longDate(l.created_at)].filter(Boolean).join(", ")}</p>
        <p className="wrote">{l.about}</p>
        {l.note && <p className="small"><b>Sent back:</b> {l.note}</p>}
        {own && l.status === "waiting" && <p className="muted small">This is yours, so another executive has to check it.</p>}
      </div>
      <span className={`badge ${l.status === "shown" && !l.paused ? "" : "badge-wait"}`}>{l.status === "back" ? "Sent back" : l.paused ? "Taken off by the member" : l.status === "waiting" ? "Waiting to be checked" : "On the shop page"}</span>
      <div className="row start-row wide">
        {l.status === "waiting" && !own && <form action={reviewListing}><Hidden id={l.id} seen={String(l.version)} kind={l.kind} approve="yes" /><button className="btn btn-small" aria-label={`Approve: ${l.name}`}>Approve</button></form>}
        {l.status !== "back" && <details><summary aria-label={`Send back: ${l.name}`}><Icon of="back" />{l.status === "shown" ? "Take off" : "Send back"}</summary>
          <form action={reviewListing} className="form"><Hidden id={l.id} seen={String(l.version)} kind={l.kind} approve="no" /><Field label="What should they change?"><textarea name="note" rows={2} required maxLength={300} /></Field><button className="btn btn-small">Send back</button></form></details>}
        <details key={l.version}><summary aria-label={`Change ${l.name}`}><Icon of="pencil" />Change</summary>
          <form action={officeSaveListing} className="form"><Hidden id={l.id} seen={String(l.version)} /><ListingFields l={l} phone={l.phone} agree={own ? undefined : AGREE} /><button className="btn">{own ? "Save and send to be checked" : "Save and show it"}</button></form>
          <form action={removeListing} className="stack tight start"><Hidden id={l.id} from="office" kind={l.kind} /><p className="muted small">Deleting also removes it from the member’s own list.</p><button className="btn btn-small btn-line" aria-label={`Delete for good: ${l.name}`}>Delete for good</button></form>
        </details>
      </div>
    </li>
  );
}

/** One part of the shop page, as executives run it. */
export function OfficeListings({ kind, all, sellers, mine }: { kind: Listing["kind"]; all: Row[]; sellers: Seller[]; mine?: string }) {
  const rank = { waiting: 0, shown: 1, back: 2 };
  const here = all.filter((l) => l.kind === kind).sort((a, b) => rank[a.status] - rank[b.status]);
  return (
    <div className="card">
      <h2>{WORDS[kind].title}</h2>
      {here.length ? <ul className="list">{here.map((l) => <Line key={l.id} l={l} own={l.member_id === mine} />)}</ul> : <Empty>None yet. Members can add theirs in My area, or you can add one for them here.</Empty>}
      <details key={here.length}><summary><Icon of="plus" />{WORDS[kind].add}</summary>
        <form action={officeSaveListing} className="form">
          <Field label="Whose is it?" hint="They can change it later in My area"><select name="owner" required defaultValue=""><option value="" disabled>Choose a member</option>{sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <ListingFields kind={kind} phone="" agree={AGREE} />
          <button className="btn">{WORDS[kind].add}</button>
        </form>
      </details>
    </div>
  );
}

export const PARTS = Object.keys(KINDS) as Listing["kind"][];
