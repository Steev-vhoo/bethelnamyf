import Link from "next/link";
import { addProgramme } from "@/app/actions";
import { Office } from "@/components/office";
import { ProgrammeFields } from "@/components/programme-fields";
import { DateTile, Empty, type Search } from "@/components/ui";
import { longDate, today, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Programme } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Programmes" };

export default async function OfficeProgrammes({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const all = await rows<Programme & { attended: number }>`
    select p.*, (select count(*) from attendance a where a.programme_id = p.id) as attended from programmes p order by held_on`;
  const coming = all.filter((p) => p.held_on >= today());
  const past = all.filter((p) => p.held_on < today()).reverse();
  return (
    <Office title="Programmes" current="/office/programmes" search={searchParams}>
      <div className="card">
        <h2>Coming up</h2>
        {coming.length ? <ul className="list">{coming.map((p) => (
          <li key={p.id}><DateTile date={p.held_on} /><div className="grow"><h3><Link href={`/office/programmes/${p.id}`}>{p.title}</Link></h3><p className="muted">{[when(p), p.venue].filter(Boolean).join(", ")}</p></div><span className={`badge ${p.published ? "" : "badge-wait"}`}>{p.published ? "Published" : "Draft"}</span></li>
        ))}</ul> : <Empty>Nothing planned yet.</Empty>}
      </div>
      <details className="card"><summary>Add a programme</summary><form action={addProgramme} className="form"><ProgrammeFields /><button className="btn">Add as a draft</button></form></details>
      <div className="card">
        <h2>Past programmes</h2>
        {past.length ? <ul className="list">{past.map((p) => <li key={p.id}><div className="grow"><h3><Link href={`/office/programmes/${p.id}`}>{p.title}</Link></h3><p className="muted">{longDate(p.held_on)}</p></div><span>{p.attended} attended</span></li>)}</ul> : <Empty>None yet.</Empty>}
      </div>
    </Office>
  );
}
