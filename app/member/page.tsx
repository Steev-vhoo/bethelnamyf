import Link from "next/link";
import { redirect } from "next/navigation";
import { replyToPart, saveMyProfile, setComing, signOut } from "@/app/actions";
import { Site } from "@/components/site";
import { Check, DateTile, Empty, Hidden, Notice, PersonFields, type Search } from "@/components/ui";
import { cedis, longDate, time, today, when } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "My area" };

export default async function Member({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  if (!me.member) redirect("/join");
  const m = me.member;
  const head = (
    <>
      <div className="spread"><h1>Welcome, {m.first_name}</h1><form action={signOut}><button className="btn btn-line">Sign out</button></form></div>
      <Notice search={searchParams} />
    </>
  );
  if (!me.approved) {
    return (
      <Site>
        <section className="section wrap stack">
          {head}
          {m.status === "declined"
            ? <p>Your request was not approved. Please speak to a Bethel MYF executive if you think this is a mistake.</p>
            : <><p>Your request has been sent. An admin will approve your account. Then you can say you’re coming, see your parts and join the WhatsApp group.</p><p><Link href="/programmes" className="btn">See programmes</Link></p></>}
        </section>
      </Site>
    );
  }
  const supabase = await db();
  const year = Number(today().slice(0, 4));
  const [nextUp, parts, duesRows, payments, link] = await Promise.all([
    supabase.from("programmes").select("*, rsvps(member_id)").eq("rsvps.member_id", m.id).eq("published", true).neq("kind", "church").gte("held_on", today()).order("held_on").limit(1).then(must),
    supabase.from("programme_parts").select("*, programmes!inner(title, held_on)").eq("member_id", m.id).gte("programmes.held_on", today()).then(must),
    supabase.rpc("my_dues", { for_year: year }).then(must),
    supabase.from("finance_entries").select("id, entry_date, amount_pesewas, dues_year").eq("dues_member_id", m.id).is("voided_at", null).order("entry_date", { ascending: false }).limit(24).then(must),
    supabase.from("site_links").select("url").eq("name", "whatsapp").maybeSingle(),
  ]);
  const next = nextUp[0];
  const coming = next?.rsvps.length > 0;
  const dues = duesRows[0] as { due_pesewas: number | null; paid_pesewas: number } | undefined;
  const left = Math.max(0, (dues?.due_pesewas ?? 0) - (dues?.paid_pesewas ?? 0));
  // Drafts are hidden from members, so a part may arrive without its programme.
  const mine = parts.filter((p) => p.programmes).sort((a, b) => a.programmes.held_on.localeCompare(b.programmes.held_on));
  return (
    <Site>
      <section className="section wrap stack">
        {head}
        <div className="grid">
          {next && (
            <div className="card indigo">
              <h2>{next.title}</h2>
              <div className="row"><DateTile date={next.held_on} /><b>{when(next)}<br />{next.venue}</b></div>
              <p>{coming ? "You’re coming. See you there." : "Are you coming?"}</p>
              <form action={setComing}><Hidden id={next.id} from="member" coming={coming ? "no" : "yes"} /><button className="btn">{coming ? "Change my reply" : "I’m coming"}</button></form>
            </div>
          )}
          <div className="card">
            <h2>My parts</h2>
            {mine.length ? (
              <ul className="list">
                {mine.map((p) => (
                  <li key={p.id}>
                    <div className="grow"><h3>{p.title}</h3><p className="muted">{p.programmes.title}, {longDate(p.programmes.held_on)}{p.starts_at && `, ${time(p.starts_at)}`}</p></div>
                    {p.reply !== "asked" && <span className="badge">{p.reply === "confirmed" ? "Accepted" : "Declined"}</span>}
                    <div className="row">
                      {p.reply !== "confirmed" && <form action={replyToPart}><Hidden id={p.id} accept="yes" /><button className="btn btn-small">Accept</button></form>}
                      {p.reply !== "declined" && <form action={replyToPart}><Hidden id={p.id} accept="no" /><button className="btn btn-small btn-line">{p.reply === "asked" ? "Decline" : "I can’t do this"}</button></form>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <Empty>No parts right now.</Empty>}
          </div>
        </div>
        <div className="grid">
          <div className="card">
            <h2>My dues</h2>
            {dues?.due_pesewas ? <><h3>{left ? `${cedis(left)} due` : "Paid in full"}</h3><p>You have paid {cedis(dues.paid_pesewas)} of {cedis(dues.due_pesewas)} for {year}. Only you and the finance officers can see this.</p></> : <Empty>Dues for {year} have not been set yet.</Empty>}
            {payments.length > 0 && <details><summary>See my payments</summary><ul className="list">{payments.map((p) => <li key={p.id}><span>{longDate(p.entry_date)}, for {p.dues_year}</span><b>{cedis(p.amount_pesewas)}</b></li>)}</ul></details>}
          </div>
          <div className="card yellow">
            <h2>WhatsApp group</h2>
            <p>You’re approved, so you can join. Other people in the group will see your phone number.</p>
            {link.data ? <p><a className="btn btn-dark" href={link.data.url}>Join the group</a></p> : <p>The link will be here soon.</p>}
          </div>
        </div>
        <div className="card">
          <h2>My profile</h2>
          <form action={saveMyProfile} className="form">
            <PersonFields p={m} />
            <Check name="feature_birthday" checked={m.feature_birthday}>Feature my birthday on the home page</Check>
            <Check name="photo_consent" checked={m.photo_consent}>I’m happy to appear in photo albums</Check>
            <button className="btn">Save my profile</button>
          </form>
        </div>
      </section>
    </Site>
  );
}
