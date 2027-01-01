import Link from "next/link";
import { Icon } from "@/components/icon";
import { addProgramme, publishSettled } from "@/app/actions";
import { Office } from "@/components/office";
import { ProgrammeFields } from "@/components/programme-fields";
import { Sheet } from "@/components/sheet";
import { DateTile, Empty, type Search } from "@/components/ui";
import { longDate, today, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Picture, Programme } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Programmes" };

export default async function OfficeProgrammes({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const all = await rows<Programme & { attended: number; lead: string | null; to_confirm: boolean | null }>`
    select p.*, x.lead, x.to_confirm, (select count(*) from attendance a where a.programme_id = p.id) as attended 
    from programmes p left join programme_plans x on x.programme_id = p.id order by held_on`;
  const album = await rows<Picture>`select id, alt from pictures where in_album order by created_at desc`;
  const coming = all.filter((p) => p.held_on >= today());
  const ready = coming.filter((p) => !p.published && !p.to_confirm).length;
  const past = all.filter((p) => p.held_on < today()).reverse();
  return (
    <Office title="Programmes" current="/office/programmes" search={searchParams} action={<div className="row"><Sheet name="programme" label="Add a programme"><h2>Add a programme</h2><form action={addProgramme} className="form"><ProgrammeFields album={album} /><button className="btn">Add as a draft</button></form></Sheet><Link href="/office/programmes/import" className="btn btn-line"><Icon of="upload" />Import a calendar</Link></div>}>
      <div className="card">
        <div className="spread"><h2><Icon of="calendar" />Coming up</h2>{ready > 1 && <form action={publishSettled}><button className="btn">Publish {ready} drafts</button></form>}</div>
        {ready > 1 && <p className="muted small">This leaves out any marked To confirm.</p>}
        {coming.length ? <ul className="list">{coming.map((p) => (
          <li key={p.id}><DateTile date={p.held_on} /><div className="grow"><h3><Link href={`/office/programmes/${p.id}`} className="cover">{p.title}</Link></h3><p className="facts">{when(p) && <span><Icon of="clock" />{when(p)}</span>}{p.venue && <span><Icon of="pin" />{p.venue}</span>}{p.lead && <span><Icon of="person" />Led by {p.lead}</span>}</p></div>{p.to_confirm && <span className="badge badge-wait">To confirm</span>}<span className={`badge ${p.published ? "" : "badge-wait"}`}>{p.published ? "Published" : "Draft"}</span><Icon of="next" /></li>
        ))}</ul> : <Empty>Nothing planned yet.</Empty>}
      </div>
      <div className="card">
        <h2><Icon of="clock" />Past programmes</h2>
        {past.length ? <ul className="list">{past.map((p) => <li key={p.id}><div className="grow"><h3><Link href={`/office/programmes/${p.id}`} className="cover">{p.title}</Link></h3><p className="muted">{longDate(p.held_on)}</p></div><span className="facts"><span><Icon of="people" />{p.attended} attended</span></span><Icon of="next" /></li>)}</ul> : <Empty>None yet.</Empty>}
      </div>
    </Office>
  );
}
