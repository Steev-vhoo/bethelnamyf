import { removeListing, reviewListing } from "@/app/actions";
import { Office } from "@/components/office";
import { Photo } from "@/components/society";
import { Empty, Field, Hidden, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { longDate } from "@/lib/format";
import { KINDS } from "@/lib/listings";
import { requireExecutive } from "@/lib/session";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Members’ listings" };
type Row = Listing & { seller: string };

export default async function Listings({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  const all = await rows<Row>`select l.*, m.first_name || ' ' || m.last_name as seller from listings l join members m on m.id = l.member_id order by l.created_at`;
  const line = (l: Row) => {
    const own = l.member_id === me.member?.id;
    return (
      <li key={l.id}>
        {l.picture_id && <a href={`/photo/${l.picture_id}`} target="_blank" rel="noopener" aria-label={`Open the picture for ${l.name}`}><Photo id={l.picture_id} alt="" className="round squared" /></a>}
        <div className="grow"><h3>{l.name}</h3><p className="muted small">{[KINDS[l.kind].one, l.seller, l.price, l.place, l.phone, longDate(l.created_at)].filter(Boolean).join(", ")}</p><p className="wrote">{l.about}</p>{l.note && <p className="small"><b>Sent back:</b> {l.note}</p>}{own && l.status === "waiting" && <p className="muted small">This is yours, so another executive has to check it.</p>}</div>
        {l.paused && <span className="badge">Taken off by the member</span>}
        <div className="row start-row">
          {l.status === "waiting" && !own && <form action={reviewListing}><Hidden id={l.id} seen={String(l.version)} approve="yes" /><button className="btn btn-small" aria-label={`Approve: ${l.name}`}>Approve</button></form>}
          {l.status !== "back" && <details><summary aria-label={`Send back: ${l.name}`}>{l.status === "shown" ? "Take off" : "Send back"}</summary>
            <form action={reviewListing} className="form"><Hidden id={l.id} seen={String(l.version)} approve="no" /><Field label="What should they change?"><textarea name="note" rows={2} required maxLength={300} /></Field><button className="btn btn-small">Send back</button></form></details>}
          {l.status === "back" && <form action={removeListing}><Hidden id={l.id} from="office" /><button className="btn btn-small btn-line" aria-label={`Delete ${l.name}`}>Delete</button></form>}
        </div>
      </li>
    );
  };
  const part = (title: string, status: Listing["status"], none: string) => {
    const these = all.filter((l) => l.status === status);
    return <div className="card"><h2>{title}</h2>{these.length ? <ul className="list">{these.map(line)}</ul> : <Empty>{none}</Empty>}</div>;
  };
  return (
    <Office title="Members’ listings" intro="What members sell, run and do. Check that each one is honest, suitable for church and clear, then approve it." current="/office/listings" search={searchParams}>
      {part("Waiting to be checked", "waiting", "Nothing is waiting.")}
      {part("On the shop page", "shown", "None yet.")}
      {part("Sent back", "back", "None.")}
    </Office>
  );
}
