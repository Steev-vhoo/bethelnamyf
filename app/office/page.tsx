import Link from "next/link";
import { Office } from "@/components/office";
import { DateTile, Empty, type Search } from "@/components/ui";
import { birthday, daysUntil, longDate, today, weekday, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "Overview" };

export default async function Overview({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const supabase = await db();
  const [statsRow, people, nextUp] = await Promise.all([
    supabase.rpc("public_stats").then(must),
    supabase.from("members").select("id, first_name, last_name, status, created_at, birth_day, birth_month, feature_birthday").in("status", ["active", "waiting"]).order("created_at").then(must),
    supabase.from("programmes").select("*, programme_parts(reply), rsvps(member_id)").neq("kind", "church").gte("held_on", today()).order("held_on").limit(1).then(must),
  ]);
  const stats = statsRow as { members: number; last_attendance: number };
  const waiting = people.filter((p) => p.status === "waiting");
  const birthdays = people.filter((p) => p.status === "active" && p.birth_day && p.birth_month)
    .map((p) => ({ ...p, days: daysUntil(p.birth_day!, p.birth_month!) })).filter((p) => p.days <= 30).sort((a, b) => a.days - b.days);
  const next = nextUp[0];
  return (
    <Office title="Overview" intro={`${weekday(today())} ${longDate(today())}`} current="/office" search={searchParams}>
      <div className="grid grid-small">
        <p className="card stat"><b>{stats.members}</b><span>members</span></p>
        <p className="card stat"><b>{waiting.length}</b><span>waiting for approval</span></p>
        <p className="card stat"><b>{stats.last_attendance}</b><span>at the last programme</span></p>
      </div>
      <div className="grid">
        {next ? (
          <div className="card indigo">
            <h2>Next programme</h2>
            <div className="row"><DateTile date={next.held_on} /><b>{next.title}<br />{[when(next), next.venue].filter(Boolean).join(", ")}</b></div>
            <p>{next.programme_parts.filter((p) => p.reply === "confirmed").length} of {next.programme_parts.length} parts are confirmed. {next.rsvps.length} {next.rsvps.length === 1 ? "person has" : "people have"} said they’re coming.{!next.published && " It is not on the public site yet."}</p>
            <p><Link href={`/office/programmes/${next.id}`} className="btn">Open the plan</Link></p>
          </div>
        ) : <div className="card"><h2>Next programme</h2><Empty>Nothing planned yet.</Empty><p><Link href="/office/programmes" className="btn">Add a programme</Link></p></div>}
        <div className="card">
          <h2>New members</h2>
          {waiting.length ? <ul className="list">{waiting.map((p) => <li key={p.id}><div><b>{p.first_name} {p.last_name}</b><p className="muted small">Asked to join {longDate(p.created_at)}</p></div></li>)}</ul> : <Empty>Nobody is waiting.</Empty>}
          <p><Link href="/office/members?status=waiting" className="btn btn-line">Open members</Link></p>
        </div>
        <div className="card">
          <h2>Birthdays coming up</h2>
          {birthdays.length ? <ul className="list">{birthdays.map((p) => <li key={p.id}><span><b>{p.first_name} {p.last_name}</b>, {p.days === 0 ? "today" : birthday(p.birth_day, p.birth_month)}</span><span className="badge">{p.feature_birthday ? "Featured" : "Private"}</span></li>)}</ul> : <Empty>None in the next 30 days.</Empty>}
        </div>
      </div>
    </Office>
  );
}
