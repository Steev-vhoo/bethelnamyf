import Link from "next/link";
import { redirect } from "next/navigation";
import { pauseListing, removeListing, saveListing } from "@/app/actions";
import { PhotoInput } from "@/components/photo-input";
import { Site } from "@/components/site";
import { Photo } from "@/components/society";
import { Check, Empty, Field, Hidden, Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { KINDS } from "@/lib/listings";
import { requireUser } from "@/lib/session";
import type { Listing } from "@/lib/types";

export const metadata = { title: "My shop listings" };

const Fields = ({ l, phone }: { l?: Listing; phone: string }) => (
  <>
    <Field label="What is it?"><select name="kind" defaultValue={l?.kind ?? "item"}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.one}</option>)}</select></Field>
    <Field label="Name"><input name="name" required maxLength={80} defaultValue={l?.name} placeholder="Homemade shito" /></Field>
    <Field label="About it" hint="What people get, sizes, opening days or how to book"><textarea name="about" required rows={4} maxLength={1000} defaultValue={l?.about} /></Field>
    <div className="pair">
      <Field label="Price, if you want to show it" hint="For example, GH₵ 40 a jar, or From GH₵ 100"><input name="price" maxLength={60} defaultValue={l?.price ?? ""} /></Field>
      <Field label="Where, if it helps" hint="For example, New Aplaku, or Online"><input name="place" maxLength={120} defaultValue={l?.place ?? ""} /></Field>
    </div>
    <Field label="Phone or WhatsApp number" hint="Anyone on the site will see this number"><input name="phone" type="tel" required pattern="\+?[0-9][0-9 ]{8,18}" title="Use digits only, such as 024 555 0100" autoComplete="tel" defaultValue={l?.phone ?? phone} /></Field>
    {l?.picture_id && <Photo id={l.picture_id} alt="Your picture now" className="mine-now" />}
    <Field label={l?.picture_id ? "New picture" : "Picture"} hint={l?.picture_id ? "Leave empty to keep this one" : "It helps people choose. If someone is in it, ask them first"}><PhotoInput /></Field>
    {l?.picture_id && <Check name="no_picture">Remove the picture</Check>}
    <Check name="agreed" required>Show my name, this number and the picture to anyone on the site</Check>
  </>
);

export default async function MyListings({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  if (!me.approved || !me.member) redirect("/member");
  const mine = await rows<Listing>`select * from listings where member_id = ${me.member.id} order by created_at desc`;
  const phone = me.member.phone ?? "";
  return (
    <Site>
      <section className="section wrap stack">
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
                <details className="wide" key={l.version}><summary aria-label={`Change ${l.name}`}>Change</summary>
                  <form action={saveListing} className="form"><Hidden id={l.id} /><Fields l={l} phone={phone} /><p className="muted small">It comes off the shop page until an executive has checked the change.</p><button className="btn">Save and send</button></form>
                  <div className="row">
                    <form action={pauseListing}><Hidden id={l.id} off={l.paused ? "no" : "yes"} /><button className="btn btn-small btn-line" aria-label={`${l.paused ? "Put back" : "Take off for now"}: ${l.name}`}>{l.paused ? "Put back" : "Take off for now"}</button></form>
                    <form action={removeListing}><Hidden id={l.id} from="member" /><button className="btn btn-small btn-line" aria-label={`Delete for good: ${l.name}`}>Delete for good</button></form>
                  </div>
                </details>
              </li>
            ))}</ul> : <Empty>Nothing yet. Add your first one.</Empty>}
          </div>
          {mine.length < 10
            ? <form action={saveListing} className="card" key={mine.length}><h2>Add one</h2><Fields phone={phone} /><button className="btn">Send it to be checked</button></form>
            : <div className="card"><h2>Add one</h2><p>You have 10, which is the most each member can add. Delete one to add another.</p></div>}
        </div>
      </section>
    </Site>
  );
}
