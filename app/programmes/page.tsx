import Link from "next/link";
import { setComing } from "@/app/actions";
import { Art, Edge } from "@/components/art";
import { Motion, PauseMotion } from "@/components/motion";
import { ShowCard } from "@/components/show-card";
import { Site } from "@/components/site";
import { Empty, Hidden, Notice, one, type Search } from "@/components/ui";
import { MONTHS, longDate, today } from "@/lib/format";
import { getMe } from "@/lib/session";
import type { Programme } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Programmes and events" };
const KINDS = [["", "All"], ["programme", "Programmes"], ["social", "Social"], ["church", "Church and holidays"]] as const;

export default async function Programmes({ searchParams }: { searchParams: Search }) {
  const wanted = one((await searchParams).kind);
  const kind = KINDS.find(([k]) => k && k === wanted)?.[0] ?? null;
  const me = await getMe();
  const [list, mine] = await Promise.all([
    rows<Programme>`select * from programmes where published and held_on >= ${today()} and (${kind}::text is null or kind::text = ${kind}) order by held_on`,
    me?.member ? rows<{ programme_id: string }>`select programme_id from rsvps where member_id = ${me.member.id}` : [],
  ]);
  const going = new Set(mine.map((r) => r.programme_id));
  const months = [...new Set(list.map((p) => p.held_on.slice(0, 7)))];
  return (
    <Site current="/programmes">
      <Motion />
      <div className="home">
      <section className="night masthead">
        <Art of="arcs" /><PauseMotion />
        <div className="wrap stack"><h1>Programmes <span>and events</span></h1><p className="lead">Find what’s on, say you’re coming, and bring a friend.</p></div>
      </section>
      <Edge to="white" />
      <section className="section wrap stack">
        <Notice search={searchParams} />
        <div className="row">
          {KINDS.map(([k, t]) => <Link key={k} href={k ? `/programmes?kind=${k}` : "/programmes"} className={`btn btn-small ${(kind ?? "") === k ? "btn-dark" : "btn-line"}`} aria-current={(kind ?? "") === k ? "true" : undefined}>{t}</Link>)}
        </div>
        {!list.length && <Empty>Nothing here yet. New dates will be added soon.</Empty>}
        {months.map((m) => (
          <div key={m} className="stack month-row">
            <h2 className="month">{MONTHS[Number(m.slice(5)) - 1]} <span>{m.slice(0, 4)}</span></h2>
            <ul className="shows shows-fill">
              {list.map((p, n) => p.held_on.startsWith(m) && (
                <ShowCard key={p.id} p={p} n={n}>
                  {me?.approved ? (
                    <form action={setComing}>
                      <Hidden id={p.id} coming={going.has(p.id) ? "no" : "yes"} />
                      <button className={going.has(p.id) ? "btn btn-small btn-going" : "btn btn-small"} aria-label={`${going.has(p.id) ? "You’re coming, change my reply" : "I’m coming"}: ${p.title}`}>{going.has(p.id) ? "You’re coming" : "I’m coming"}</button>
                    </form>
                  ) : <Link href={me ? "/member" : "/sign-in"} className="btn btn-small" aria-label={`I’m coming: ${p.title}, ${longDate(p.held_on)}`}>I’m coming</Link>}
                </ShowCard>
              ))}
            </ul>
          </div>
        ))}
      </section>
      </div>
    </Site>
  );
}
