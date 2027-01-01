import Link from "next/link";
import { VerseCard } from "@/components/daily-verse";
import { Face } from "@/components/face";
import { Icon } from "@/components/icon";
import { Office, QuickActions } from "@/components/office";
import { DateTile, Empty, type Search } from "@/components/ui";
import { birthday, daysUntil, longDate, today, weekday, when } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Member, Programme, Stats } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Overview" };

export default async function Overview({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  const [[{ stats }], people, [next], [orders], [lessons], [listings]] = await Promise.all([
    rows<{ stats: Stats }>`select public_stats() as stats`,
    rows<Member>`select * from members where status in ('active', 'waiting') order by created_at`,
    rows<Programme & { parts: number; confirmed: number; going: number }>`
      select p.*, (select count(*) from programme_parts x where x.programme_id = p.id) as parts,
        (select count(*) from programme_parts x where x.programme_id = p.id and x.reply = 'confirmed') as confirmed,
        (select count(*) from rsvps r where r.programme_id = p.id) as going
      from programmes p where kind <> 'church' and held_on >= ${today()} order by held_on limit 1`,
    rows<{ n: number }>`select count(*) as n from orders where status in ('new', 'ready')`,
    rows<{ n: number }>`select count(*) as n from challenge_learnings where status = 'waiting'`,
    rows<{ n: number; kind: string }>`select count(*) as n, min(kind) as kind from listings where status = 'waiting'`,
  ]);
  const waiting = people.filter((p) => p.status === "waiting");
  const birthdays = people.filter((p) => p.status === "active" && p.birth_day && p.birth_month)
    .map((p) => ({ ...p, days: daysUntil(p.birth_day!, p.birth_month!) })).filter((p) => p.days <= 30).sort((a, b) => a.days - b.days);
  return (
    <Office title="Overview" intro={`${me.member ? `Hello ${me.member.first_name}. ` : ""}${weekday(today())} ${longDate(today())}`} current="/office" search={searchParams}>
      <div className="grid grid-small">
        <p className="card stat"><Icon of="people" /><b>{stats.members}</b><span>{stats.members === 1 ? "member" : "members"}</span></p>
        <Link href="/office/members?status=waiting" className="card stat"><Icon of="clock" /><b>{waiting.length}</b><span>waiting for approval</span></Link>
        <p className="card stat"><Icon of="tick" /><b>{stats.last_attendance}</b><span>at the last programme</span></p>
        {lessons.n > 0 && <Link href="/office/challenges" className="card stat"><Icon of="book" /><b>{lessons.n}</b><span>{lessons.n === 1 ? "lesson" : "lessons"} to review</span></Link>}
        {listings.n > 0 && <Link href={`/office/shop?part=${listings.kind}`} className="card stat"><Icon of="bag" /><b>{listings.n}</b><span>shop {listings.n === 1 ? "listing" : "listings"} to check</span></Link>}
        {me.can("shop_manager") && <Link href="/office/shop" className="card stat"><Icon of="till" /><b>{orders.n}</b><span>open shop {orders.n === 1 ? "order" : "orders"}</span></Link>}
      </div>
      <QuickActions me={me} />
      <div className="grid">
        {next ? (
          <div className="card indigo">
            <h2><Icon of="calendar" />Next programme</h2>
            <div className="row when-row"><DateTile date={next.held_on} /><b>{next.title}<br />{[when(next), next.venue].filter(Boolean).join(", ")}</b></div>
            <p>{next.confirmed} of {next.parts} parts are confirmed. {next.going} {next.going === 1 ? "person has" : "people have"} said they’re coming.{!next.published && " It is not on the public site yet."}</p>
            <p><Link href={`/office/programmes/${next.id}`} className="btn">Open the plan</Link></p>
          </div>
        ) : <div className="card"><h2><Icon of="calendar" />Next programme</h2><Empty>Nothing planned yet.</Empty><p><Link href="/office/programmes" className="btn">Add a programme</Link></p></div>}
        <div className="card">
          <h2><Icon of="person" />New members</h2>
          {waiting.length ? <ul className="list">{waiting.map((p) => <li key={p.id}><Face name={`${p.first_name} ${p.last_name}`} /><div className="grow"><b>{p.first_name} {p.last_name}</b><p className="muted small">Asked to join {longDate(p.created_at)}</p></div></li>)}</ul> : <Empty>Nobody is waiting.</Empty>}
          <p><Link href="/office/members?status=waiting" className="btn btn-line">Open members</Link></p>
        </div>
        <div className="card">
          <h2><Icon of="cake" />Birthdays coming up</h2>
          {birthdays.length ? <ul className="list">{birthdays.map((p) => <li key={p.id}><Face name={`${p.first_name} ${p.last_name}`} /><div className="grow"><b>{p.first_name} {p.last_name}</b><p className="muted small">{p.days === 0 ? "Today" : birthday(p.birth_day, p.birth_month)}</p></div><span className="badge">{p.feature_birthday ? "Featured" : "Private"}</span></li>)}</ul> : <Empty>None in the next 30 days.</Empty>}
        </div>
      </div>
      <VerseCard date={today()} />
    </Office>
  );
}
