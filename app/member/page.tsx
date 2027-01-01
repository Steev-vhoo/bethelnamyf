import Link from "next/link";
import { Icon } from "@/components/icon";
import { redirect } from "next/navigation";
import { replyToPart, saveMyProfile, setComing, signOut } from "@/app/actions";
import { VerseCard } from "@/components/daily-verse";
import { Sheet } from "@/components/sheet";
import { Site } from "@/components/site";
import { Badge } from "@/components/stars";
import { Check, DateTile, Empty, Hidden, Notice, PersonFields, type Search } from "@/components/ui";
import { birthday, cedis, longDate, time, today, when } from "@/lib/format";
import { BADGES, badgesFor, finished, stars } from "@/lib/quiz";
import { myRuns } from "@/lib/quiz-runs";
import { requireUser } from "@/lib/session";
import { orderNo } from "@/lib/shop";
import type { Entry, Order, Part, Programme } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "My area" };

export default async function Member({ searchParams }: { searchParams: Search }) {
  const me = await requireUser();
  if (!me.member) redirect("/join");
  const m = me.member;
  const head = (
    <>
      <div className="spread"><h1>Welcome, {m.first_name}</h1><form action={signOut} className="wide-only"><button className="btn btn-line">Sign out</button></form></div>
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
  const year = Number(today().slice(0, 4));
  const [[next], mine, [dues], payments, [whatsapp], orders, [points], quizzes] = await Promise.all([
    rows<Programme & { coming: boolean }>`
      select p.*, exists (select 1 from rsvps r where r.programme_id = p.id and r.member_id = ${m.id}) as coming
      from programmes p where published and kind <> 'church' and held_on >= ${today()} order by held_on limit 1`,
    rows<Part & { programme: string; held_on: string }>`
      select x.*, p.title as programme, p.held_on from programme_parts x join programmes p on p.id = x.programme_id
      where x.member_id = ${m.id} and p.held_on >= ${today()} order by p.held_on, x.starts_at`,
    rows<{ due_pesewas: number | null; paid_pesewas: number }>`select * from my_dues(${year})`,
    rows<Entry>`select * from finance_entries where dues_member_id = ${m.id} and voided_at is null order by entry_date desc limit 24`,
    rows<{ url: string }>`select url from site_links where name = 'whatsapp'`,
    rows<Order>`select * from orders where user_id = ${me.userId} order by number desc limit 10`,
    rows<{ p: number }>`select my_points(${`${today().slice(0, 7)}-01`}) as p`,
    myRuns(),
  ]);
  const runs = quizzes.map((q) => q.run), won = badgesFor(runs), done = runs.filter(finished).length, collected = runs.reduce((n, r) => n + stars(r), 0);
  const coming = next?.coming;
  const left = Math.max(0, (dues?.due_pesewas ?? 0) - (dues?.paid_pesewas ?? 0));
  return (
    <Site>
      <section className="section wrap stack area">
        <div className="card indigo me">
          <span className="me-face" aria-hidden="true">{m.first_name[0]}</span>
          <div className="grow"><h1>Welcome, {m.first_name}</h1>{m.team && <p>{m.team} team</p>}</div>
          <form action={signOut} className="wide-only"><button className="btn btn-ghost">Sign out</button></form>
          <ul>
            <li><Link href="/challenges"><b>{points.p}</b>points this month</Link></li>
            <li><a href="#badges"><b>{collected}</b>{collected === 1 ? "star" : "stars"}</a></li>
            <li><a href="#dues"><b>{dues?.due_pesewas ? (left ? cedis(left) : "Paid") : "–"}</b>{dues?.due_pesewas && left ? "dues left" : "dues"}</a></li>
          </ul>
        </div>
        <Notice search={searchParams} />
        <VerseCard date={today()} />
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
            <h2><Icon of="note" />My parts</h2>
            {mine.length ? (
              <ul className="list">
                {mine.map((p) => (
                  <li key={p.id}>
                    <div className="grow"><h3>{p.title}</h3><p className="muted">{p.programme}, {longDate(p.held_on)}{p.starts_at && `, ${time(p.starts_at)}`}</p></div>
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
          <div className="card" id="dues">
            <h2><Icon of="coins" />My dues</h2>
            {dues?.due_pesewas ? <><h3>{left ? `${cedis(left)} due` : "Paid in full"}</h3><p>You have paid {cedis(dues.paid_pesewas)} of {cedis(dues.due_pesewas)} for {year}. Only you and the finance officers can see this.</p></> : <Empty>Dues for {year} have not been set yet.</Empty>}
            {payments.length > 0 && <details><summary><Icon of="down" />See my payments</summary><ul className="list">{payments.map((p) => <li key={p.id}><span>{longDate(p.entry_date)}, for {p.dues_year}</span><b>{cedis(p.amount_pesewas)}</b></li>)}</ul></details>}
          </div>
          <div className="card yellow">
            <h2><Icon of="chat" />WhatsApp group</h2>
            <p>You’re approved, so you can join. Other people in the group will see your phone number.</p>
            {whatsapp ? <p><a className="btn btn-dark" href={whatsapp.url}>Join the group</a></p> : <p>The link will be here soon.</p>}
          </div>
        </div>
        <div className="grid">
          <div className="card blue">
            <h2><Icon of="trophy" />My points</h2>
            <p><b>{points.p}</b> this month{m.team && ` for ${m.team}`}. Only you can see your own.</p>
            <p><Link href="/challenges" className="btn">Take a challenge</Link></p>
          </div>
          <div className="card">
            <h2><Icon of="bag" />My shop</h2>
            {orders.length ? <ul className="list">{orders.map((o) => <li key={o.id}><Link href={`/shop/order/${o.id}`} className="textlink">{orderNo(o.number)}, {cedis(o.total_pesewas)}</Link><span className="badge">{{ new: "Being prepared", ready: "Ready to collect", collected: "Collected", cancelled: "Cancelled" }[o.status]}</span></li>)}</ul> : <Empty>Nothing ordered yet.</Empty>}
            <div className="row"><Link href="/member/listings" className="btn">Sell or offer something</Link><Link href="/shop" className="btn btn-line">Visit the shop</Link></div>
          </div>
        </div>
        <div className="card indigo" id="badges">
          <h2><Icon of="trophy" />My badges</h2>
          <p>{done ? `You’ve finished ${done} ${done === 1 ? "quiz" : "quizzes"} and collected ${collected} ${collected === 1 ? "star" : "stars"}. Only you can see this.` : "Play a quiz to win your first badge. Only you can see this."}</p>
          <ul className="medals">{BADGES.map((b) => <Badge key={b.name} name={b.name} earned={won.includes(b.name)} />)}</ul>
        </div>
        <div className="card">
          <h2><Icon of="person" />My profile</h2>
          <p>{m.phone ?? "No phone number"}. Birthday: {birthday(m.birth_day, m.birth_month)}.</p>
          <div><Sheet name="profile" label="Change my profile" line icon="pencil"><h2>My profile</h2><form action={saveMyProfile} className="form">
            <PersonFields p={m} />
            <Check name="feature_birthday" checked={m.feature_birthday}>Feature my birthday on the home page</Check>
            <Check name="photo_consent" checked={m.photo_consent}>I’m happy to appear in photo albums</Check>
            <Check name="lesson_emails" checked={m.lesson_emails}>Email me about lessons from reading challenges</Check>
            <Check name="listing_emails" checked={m.listing_emails}>Email me about shop listings</Check>
            <button className="btn">Save my profile</button>
          </form></Sheet></div>
        </div>
      </section>
    </Site>
  );
}
