import { Icon } from "@/components/icon";
import { notFound } from "next/navigation";
import { saveMember } from "@/app/actions";
import { Office } from "@/components/office";
import { Back, Check, Empty, Field, Hidden, PersonFields, type Search } from "@/components/ui";
import { isId, longDate } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Member } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Member" };

export default async function MemberRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const me = await requireExecutive();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [m] = await rows<Member>`select * from members where id = ${id}`;
  if (!m) notFound();
  const came = await rows<{ id: string; title: string; held_on: string }>`
    select p.id, p.title, p.held_on from attendance a join programmes p on p.id = a.programme_id where a.member_id = ${id} order by p.held_on desc`;
  // Accounts are approved from the members list. After that, only an admin changes the status.
  const canSetStatus = m.status !== "waiting" && (me.admin || !m.user_id);
  return (
    <Office title={`${m.first_name} ${m.last_name}`} intro={m.user_id ? "Has a sign-in" : "No sign-in yet"} current="/office/members" search={searchParams} action={<Back href="/office/members">All members</Back>}>
      <div className="grid">
        <form action={saveMember} className="card">
          <Hidden id={m.id} />
          <h2><Icon of="person" />Details</h2>
          <PersonFields p={m} />
          <div className="pair"><Field label="Team"><input name="team" defaultValue={m.team ?? ""} maxLength={60} /></Field><Field label="Joined on"><input name="joined_on" type="date" defaultValue={m.joined_on ?? ""} /></Field></div>
          {canSetStatus && <Field label="Status"><select name="status" defaultValue={m.status}><option value="active">Active</option><option value="away">Away</option><option value="declined">No longer a member</option></select></Field>}
          <Check name="feature_birthday" checked={m.feature_birthday}>Agreed to be featured in their birthday month</Check>
          <Check name="photo_consent" checked={m.photo_consent}>Agreed to appear in photo albums</Check>
          <button className="btn">Save</button>
        </form>
        <div className="card"><h2><Icon of="tick" />Attendance</h2>{came.length ? <ul className="list">{came.map((p) => <li key={p.id}><b>{p.title}</b><span>{longDate(p.held_on)}</span></li>)}</ul> : <Empty>No attendance recorded yet.</Empty>}</div>
      </div>
    </Office>
  );
}
