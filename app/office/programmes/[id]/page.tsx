import { notFound } from "next/navigation";
import { addPart, assignPart, markAttendance, publishProgramme, removePart, saveProgramme } from "@/app/actions";
import { Office } from "@/components/office";
import { ProgrammeFields } from "@/components/programme-fields";
import { Empty, Field, Hidden, type Search } from "@/components/ui";
import { longDate, time, weekday, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "Programme" };
const REPLY = { asked: "Asked", confirmed: "Confirmed", declined: "Declined" };

export default async function Plan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireExecutive();
  const { id } = await params;
  const supabase = await db();
  const { data: p } = await supabase.from("programmes").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const [parts, people, here, coming] = await Promise.all([
    supabase.from("programme_parts").select("*").eq("programme_id", id).order("starts_at", { nullsFirst: false }).order("created_at").then(must),
    supabase.from("members").select("id, first_name, last_name, status").in("status", ["active", "away"]).order("first_name").order("last_name").then(must),
    supabase.from("attendance").select("member_id").eq("programme_id", id).then(must),
    supabase.from("rsvps").select("member_id").eq("programme_id", id).then(must),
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
      <details className="card"><summary>Edit details</summary><form action={saveProgramme} className="form"><Hidden id={id} /><ProgrammeFields p={p} /><button className="btn">Save details</button></form></details>
    </Office>
  );
}
