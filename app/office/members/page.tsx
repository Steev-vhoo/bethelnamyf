import Link from "next/link";
import { addMember, approveMember, declineMember } from "@/app/actions";
import { Office } from "@/components/office";
import { Sheet } from "@/components/sheet";
import { Check, Empty, Field, Hidden, PersonFields, one, type Search } from "@/components/ui";
import { birthday, longDate } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Member } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Members" };
const TABS = [["", "All"], ["active", "Active"], ["away", "Away"], ["waiting", "Waiting"], ["declined", "Declined"]];

export default async function Members({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  const s = await searchParams;
  const q = one(s.q).trim().toLowerCase();
  const status = one(s.status);
  const all = await rows<Member>`select * from members order by first_name, last_name`;
  const waiting = all.filter((m) => m.status === "waiting" && m.user_id);
  const unlinked = all.filter((m) => !m.user_id && (m.status === "active" || m.status === "away"));
  const list = all.filter((m) => (status ? m.status === status : m.status !== "declined")
    && `${m.first_name} ${m.last_name} ${m.team ?? ""} ${m.phone ?? ""}`.toLowerCase().includes(q));
  return (
    <Office title="Members" intro="Phone numbers are visible to executives only." current="/office/members" search={searchParams}
      action={<Sheet name="member" label="Add a member"><h2>Add a member</h2><form action={addMember} className="form">
          <PersonFields />
          <div className="pair"><Field label="Team"><input name="team" maxLength={60} /></Field><Field label="Joined on"><input name="joined_on" type="date" /></Field></div>
          <Check name="feature_birthday">They agreed to be featured in their birthday month</Check>
          <Check name="photo_consent">They agreed to appear in photo albums</Check>
          <button className="btn">Add member</button>
        </form></Sheet>}>
      {waiting.length > 0 && (
        <div className="card">
          <h2>Waiting for approval</h2>
          {!me.admin && <p>An admin approves new accounts.</p>}
          <ul className="list">
            {waiting.map((m) => (
              <li key={m.id}>
                <div className="grow"><b>{m.first_name} {m.last_name}</b><p className="muted small">{m.phone ?? "No phone"}. Birthday {birthday(m.birth_day, m.birth_month)}. Asked {longDate(m.created_at)}.</p></div>
                {me.admin && (
                  <>
                    <form action={approveMember} className="row grow">
                      <Hidden id={m.id} />
                      <div className="grow"><Field label="Already in our records?">
                        <select name="existing_id" defaultValue="">
                          <option value="">No, this is a new member</option>
                          {unlinked.map((u) => <option key={u.id} value={u.id}>{u.first_name} {u.last_name}{u.phone && `, ${u.phone}`}</option>)}
                        </select>
                      </Field></div>
                      <button className="btn">Approve</button>
                    </form>
                    <form action={declineMember}><Hidden id={m.id} /><button className="btn btn-line">Decline</button></form>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="card">
        <form className="row find" role="search">
          <div className="grow"><Field label="Search members"><input name="q" type="search" defaultValue={q} placeholder="Name, team or phone" /></Field></div>
          <div><Field label="Show"><select name="status" defaultValue={status}>{TABS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field></div>
          <button className="btn btn-dark" style={{ alignSelf: "flex-end" }}>Search</button>
        </form>
        {list.length ? (
          <div className="tablewrap"><table className="cards people-table">
            <thead><tr>{["Name", "Phone", "Team", "Birthday", "Status"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{list.map((m) => (
              <tr key={m.id}><th scope="row"><Link href={`/office/members/${m.id}`}>{m.first_name} {m.last_name}</Link></th><td>{m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>{m.phone}</a>}</td><td>{m.team ?? ""}</td><td>{birthday(m.birth_day, m.birth_month)}</td><td><span className={`badge ${m.status === "waiting" ? "badge-wait" : ""}`}>{m.status[0].toUpperCase() + m.status.slice(1)}</span></td></tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>No members match. Try another name or team.</Empty>}
      </div>
    </Office>
  );
}
