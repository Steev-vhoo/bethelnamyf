import { notFound } from "next/navigation";
import { addPart, assignPart, markAttendance, publishProgramme, removePart, savePlan, saveProgramme, setProgrammePicture } from "@/app/actions";
import { Office } from "@/components/office";
import { ProgrammeFields } from "@/components/programme-fields";
import { Check, Empty, Field, Hidden, type Search } from "@/components/ui";
import { isId, longDate, time, weekday, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Member, Part, Picture, Plan, Programme } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Programme" };
const REPLY = { asked: "Asked", confirmed: "Confirmed", declined: "Declined" };

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireExecutive();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [p] = await rows<Programme>`select * from programmes where id = ${id}`;
  if (!p) notFound();
  const [parts, people, here, coming, [plan], pictures] = await Promise.all([
    rows<Part>`select * from programme_parts where programme_id = ${id} order by starts_at nulls last, created_at`,
    rows<Member>`select * from members where status in ('active', 'away') order by first_name, last_name`,
    rows<{ member_id: string }>`select member_id from attendance where programme_id = ${id}`,
    rows<{ member_id: string }>`select member_id from rsvps where programme_id = ${id}`,
    rows<Plan>`select * from programme_plans where programme_id = ${id}`,
    rows<Picture>`select id, alt from pictures where in_album order by created_at desc`,
  ]);
  const present = new Set(here.map((a) => a.member_id));
  const going = new Set(coming.map((a) => a.member_id));
  const options = <><option value="">Not chosen yet</option>{people.map((m) => <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>)}</>;
  return (
    <Office title={p.title} intro={`${weekday(p.held_on)} ${longDate(p.held_on)}. ${[when(p), p.venue].filter(Boolean).join(", ")}`} current="/office/programmes" search={searchParams}
      action={<form action={publishProgramme}><Hidden id={id} published={p.published ? "no" : "yes"} /><button className={`btn ${p.published ? "btn-line" : ""}`}>{p.published ? "Hide from the site" : "Publish"}</button></form>}>
      <div className="card">
        <h2>Order of programme</h2>
        {parts.length ? (
          <ul className="list">
            {parts.map((x) => (
              <li key={x.id}>
                <b style={{ width: 80 }}>{time(x.starts_at)}</b>
                <b className="grow">{x.title}</b>
                <form action={assignPart} className="row"><Hidden id={x.id} programme_id={id} /><select name="member_id" defaultValue={x.member_id ?? ""} aria-label={`Who does ${x.title}`} style={{ width: 200 }}>{options}</select><button className="btn btn-small btn-line">Save</button></form>
                <span className={`badge ${x.reply === "confirmed" ? "" : "badge-wait"}`}>{x.member_id ? REPLY[x.reply] : "Open"}</span>
                <form action={removePart}><Hidden id={x.id} programme_id={id} /><button className="btn btn-small btn-line" aria-label={`Remove ${x.title}`}>Remove</button></form>
              </li>
            ))}
          </ul>
        ) : <Empty>No parts yet. Add the first one below.</Empty>}
        <details><summary>Add a part</summary>
          <form action={addPart} className="form"><Hidden programme_id={id} />
            <Field label="Part"><input name="title" required maxLength={120} placeholder="Opening prayer" /></Field>
            <div className="pair"><Field label="Time"><input name="starts_at" type="time" /></Field><Field label="Who"><select name="member_id" defaultValue="">{options}</select></Field></div>
            <button className="btn">Add part</button>
          </form>
        </details>
      </div>
      <div className="card" id="attendance">
        <h2>Attendance</h2>
        <p>Tap a name as people arrive. {present.size} of {people.length} are here. {going.size} said they’re coming.</p>
        <div className="people">
          {people.map((m) => (
            <form key={m.id} action={markAttendance}><Hidden id={m.id} programme_id={id} here={present.has(m.id) ? "no" : "yes"} />
              <button className={`btn btn-small ${present.has(m.id) ? "here" : "btn-line"}`} aria-pressed={present.has(m.id)}>{present.has(m.id) && "✓ "}{m.first_name} {m.last_name}{going.has(m.id) && !present.has(m.id) && " (coming)"}</button>
            </form>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="spread"><h2>Planning notes</h2>{plan?.to_confirm && <span className="badge badge-wait">To confirm</span>}</div>
        <p className="muted small">Only executives can see these.</p>
        <form action={savePlan} className="form">
          <Hidden id={id} />
          <div className="pair"><Field label="Lead person"><input name="lead" maxLength={120} defaultValue={plan?.lead ?? ""} /></Field><Field label="Goal"><input name="goal" maxLength={60} defaultValue={plan?.goal ?? ""} /></Field></div>
          <div className="pair"><Field label="Partner society"><input name="partner" maxLength={120} defaultValue={plan?.partner ?? ""} /></Field><Field label="Other events around that day"><input name="nearby" maxLength={200} defaultValue={plan?.nearby ?? ""} /></Field></div>
          <Field label="Notes"><textarea name="notes" rows={3} maxLength={1000} defaultValue={plan?.notes ?? ""} /></Field>
          <Check name="church_support" checked={plan?.church_support}>Needs church support</Check>
          <Check name="to_confirm" checked={plan?.to_confirm}>Still to confirm</Check>
          <button className="btn">Save notes</button>
        </form>
      </div>
      {pictures.length > 0 && (
        <details className="card"><summary>Photo on the site</summary><form action={setProgrammePicture} className="form"><Hidden id={id} />
          <Field label="Choose from the album"><select name="picture_id" defaultValue={p.picture_id ?? ""}><option value="">No photo</option>{pictures.map((x) => <option key={x.id} value={x.id}>{x.alt}</option>)}</select></Field>
          <button className="btn">Save photo</button></form></details>
      )}
      <details className="card"><summary>Edit details</summary><form action={saveProgramme} className="form"><Hidden id={id} /><ProgrammeFields p={p} /><button className="btn">Save details</button></form></details>
    </Office>
  );
}
