import Link from "next/link";
import { Icon } from "@/components/icon";
import { redirect } from "next/navigation";
import { pauseListing, removeListing, saveListing } from "@/app/actions";
import { ListingFields } from "@/components/listing-fields";
import { Site } from "@/components/site";
import { Empty, Hidden, Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { KINDS } from "@/lib/listings";
import { requireUser } from "@/lib/session";
import type { Listing } from "@/lib/types";

export const metadata = { title: "My shop listings" };

export default async function MyListings({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  if (!me.approved || !me.member) redirect("/member");
  const mine = await rows<Listing>`select * from listings where member_id = ${me.member.id} order by created_at desc`;
  const phone = me.member.phone ?? "";
  return (
    <Site>
      <section className="section wrap stack area">
        <p className="row"><Link href="/member" className="textlink">My area</Link><Link href="/shop" className="textlink">The shop page</Link></p>
        <h1>My shop listings</h1>
        <Notice search={searchParams} />
        <p className="lead">Add what you sell, a business you run or a service you offer. An executive checks each one before it goes on the shop page. Buyers contact you and pay you directly.</p>
        <div className="grid">
          <div className="card">
            <h2>Yours</h2>
            {mine.length ? <ul className="list">{mine.map((l) => (
              <li key={l.id}>
                <div className="grow"><h3>{l.name}</h3><p className="muted small">{KINDS[l.kind].one}{l.price && `, ${l.price}`}</p>{l.status === "back" && <p><b>An executive asks:</b> {l.note}</p>}</div>
                <span className={`badge ${l.status === "shown" && !l.paused ? "" : "badge-wait"}`}>{l.status === "back" ? "Needs a change" : l.paused ? "Taken off by you" : l.status === "waiting" ? "Waiting to be checked" : "On the shop page"}</span>
                <details className="wide" key={l.version}><summary aria-label={`Change ${l.name}`}><Icon of="pencil" />Change</summary>
                  <form action={saveListing} className="form"><Hidden id={l.id} /><ListingFields l={l} phone={phone} /><p className="muted small">It comes off the shop page until an executive has checked the change.</p><button className="btn">Save and send</button></form>
                  <div className="row">
                    <form action={pauseListing}><Hidden id={l.id} off={l.paused ? "no" : "yes"} /><button className="btn btn-small btn-line" aria-label={`${l.paused ? "Put back" : "Take off for now"}: ${l.name}`}>{l.paused ? "Put back" : "Take off for now"}</button></form>
                    <form action={removeListing}><Hidden id={l.id} from="member" /><button className="btn btn-small btn-line" aria-label={`Delete for good: ${l.name}`}>Delete for good</button></form>
                  </div>
                </details>
              </li>
            ))}</ul> : <Empty>Nothing yet. Add your first one.</Empty>}
          </div>
          {mine.length < 10
            ? <form action={saveListing} className="card" key={mine.length}><h2>Add one</h2><ListingFields phone={phone} /><button className="btn">Send it to be checked</button></form>
            : <div className="card"><h2>Add one</h2><p>You have 10, which is the most each member can add. Delete one to add another.</p></div>}
        </div>
      </section>
    </Site>
  );
}
