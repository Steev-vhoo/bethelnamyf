import { notFound } from "next/navigation";
import { saveMember } from "@/app/actions";
import { Office } from "@/components/office";
import { Back, Check, Empty, Field, Hidden, PersonFields, type Search } from "@/components/ui";
import { longDate } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "Member" };

export default async function MemberRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const me = await requireExecutive();
  const { id } = await params;
  const supabase = await db();
  const { data: m } = await supabase.from("members").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  const came = await supabase.from("attendance").select("programmes(id, title, held_on)").eq("member_id", id).then(must);
  // Accounts are approved from the members list. After that, only an admin changes the status.
  const canSetStatus = m.status !== "waiting" && (me.admin || !m.user_id);
  return (
    <Office title={`${m.first_name} ${m.last_name}`} intro={m.user_id ? "Has a sign-in" : "No sign-in yet"} current="/office/members" search={searchParams} action={<Back href="/office/members">All members</Back>}>
      <div className="grid">
        <form action={saveMember} className="card">
          <Hidden id={m.id} />
          <h2>Details</h2>
          <PersonFields p={m} />
          <div className="pair"><Field label="Team"><input name="team" defaultValue={m.team ?? ""} maxLength={60} /></Field><Field label="Joined on"><input name="joined_on" type="date" defaultValue={m.joined_on ?? ""} /></Field></div>
          {canSetStatus && <Field label="Status"><select name="status" defaultValue={m.status}><option value="active">Active</option><option value="away">Away</option><option value="declined">No longer a member</option></select></Field>}
          <Check name="feature_birthday" checked={m.feature_birthday}>Agreed to be featured in their birthday month</Check>
          <Check name="photo_consent" checked={m.photo_consent}>Agreed to appear in photo albums</Check>
          <button className="btn">Save</button>
        </form>
        <div className="card"><h2>Attendance</h2>{came.length ? <ul className="list">{came.map((a) => a.programmes && <li key={a.programmes.id}><b>{a.programmes.title}</b><span>{longDate(a.programmes.held_on)}</span></li>)}</ul> : <Empty>No attendance recorded yet.</Empty>}</div>
      </div>
    </Office>
  );
}
