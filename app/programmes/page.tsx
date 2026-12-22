import Link from "next/link";
import { setComing } from "@/app/actions";
import { Site } from "@/components/site";
import { DateTile, Empty, Hidden, Notice, one, type Search } from "@/components/ui";
import { longDate, today, when } from "@/lib/format";
import { getMe } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "Programmes and events" };
const KINDS = [["", "All"], ["programme", "Programmes"], ["social", "Social"], ["church", "Church and holidays"]] as const;

export default async function Programmes({ searchParams }: { searchParams: Search }) {
  const wanted = one((await searchParams).kind);
  const kind = KINDS.find(([k]) => k && k === wanted)?.[0];
  const supabase = await db();
  const me = await getMe();
  let q = supabase.from("programmes").select("*").eq("published", true).gte("held_on", today()).order("held_on");
  if (kind) q = q.eq("kind", kind);
  const [list, mine] = await Promise.all([
    q.then(must),
    me?.member ? supabase.from("rsvps").select("programme_id").eq("member_id", me.member.id).then(must) : [],
  ]);
  const going = new Set(mine.map((r) => r.programme_id));
  return (
    <Site current="/programmes">
      <section className="section card indigo" style={{ borderRadius: 0 }}><div className="wrap stack"><h1 style={{ color: "var(--yellow)" }}>Programmes and events</h1><p>Find what’s on, say you’re coming, and bring a friend.</p></div></section>
      <section className="section wrap stack">
        <Notice search={searchParams} />
        <div className="row">
          {KINDS.map(([k, t]) => <Link key={k} href={k ? `/programmes?kind=${k}` : "/programmes"} className={`btn btn-small ${(kind ?? "") === k ? "btn-dark" : "btn-line"}`} aria-current={(kind ?? "") === k ? "true" : undefined}>{t}</Link>)}
        </div>
        {list.length ? (
          <ul className="list">
            {list.map((p) => (
              <li key={p.id}>
                <DateTile date={p.held_on} />
                <div className="grow stack tight"><h3>{p.title}</h3>{p.summary && <p>{p.summary}</p>}<p className="muted small">{longDate(p.held_on)}. {[when(p), p.venue].filter(Boolean).join(", ")}</p></div>
                {me?.approved ? (
                  <form action={setComing}>
                    <Hidden id={p.id} coming={going.has(p.id) ? "no" : "yes"} />
                    <button className={`btn ${going.has(p.id) ? "btn-dark" : "btn-line"}`} aria-label={`${going.has(p.id) ? "You’re coming, change my reply" : "I’m coming"}: ${p.title}`}>{going.has(p.id) ? "You’re coming" : "I’m coming"}</button>
                  </form>
                ) : <Link href={me ? "/member" : "/sign-in"} className="btn btn-line">I’m coming</Link>}
              </li>
            ))}
          </ul>
        ) : <Empty>Nothing here yet. New dates will be added soon.</Empty>}
      </section>
    </Site>
  );
}
