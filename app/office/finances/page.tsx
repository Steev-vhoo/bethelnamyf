import { addEntry, setDuesRate, voidEntry } from "@/app/actions";
import { Office } from "@/components/office";
import { Empty, Field, Hidden, one, type Search } from "@/components/ui";
import { MONTHS, cedis, longDate, today } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { db, must } from "@/lib/supabase";

export const metadata = { title: "Finances" };

export default async function Finances({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  if (!me.can("fellowship_finances")) {
    return (
      <Office title="Finances" current="/office/finances" search={searchParams}>
        <div className="card"><h2>You don’t have access</h2><p>Fellowship finances are open only to people a super admin has named. Being an executive is not enough on its own.</p></div>
      </Office>
    );
  }
  const asked = one((await searchParams).month);
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) ? asked : today().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const supabase = await db();
  const [sums, entries, people, paid, rate] = await Promise.all([
    supabase.rpc("finance_month", { month_start: start }).then(must),
    supabase.from("finance_entries").select("*").gte("entry_date", start).lte("entry_date", end).order("entry_date").order("recorded_at").then(must),
    supabase.from("members").select("id, user_id, first_name, last_name, status").in("status", ["active", "away"]).order("first_name").order("last_name").then(must),
    supabase.rpc("dues_paid", { for_year: y }).then(must),
    supabase.from("dues_rates").select("amount_pesewas").eq("year", y).maybeSingle(),
  ]);
  const { opening, money_in, money_out } = sums[0];
  const name = new Map(people.map((p) => [p.user_id, `${p.first_name} ${p.last_name}`]));
  const paidBy = new Map(paid.map((p) => [p.member_id, p.paid_pesewas]));
  const due = rate.data?.amount_pesewas;
  const balances = entries.reduce<number[]>((acc, e) => [...acc, (acc.at(-1) ?? opening) + (e.voided_at ? 0 : e.kind === "income" ? e.amount_pesewas : -e.amount_pesewas)], []);
  return (
    <Office title="Fellowship finances" intro={`${MONTHS[m - 1]} ${y}`} current="/office/finances" search={searchParams}
      action={<form className="row"><Field label="Month"><input name="month" type="month" defaultValue={month} /></Field><button className="btn btn-dark" style={{ alignSelf: "flex-end" }}>Show</button></form>}>
      <div className="grid">
        <p className="card stat"><b style={{ fontSize: 36 }}>{cedis(opening + money_in - money_out)}</b><span>balance at the end of the month</span></p>
        <p className="card stat"><b style={{ fontSize: 36 }}>{cedis(money_in)}</b><span>money in</span></p>
        <p className="card stat"><b style={{ fontSize: 36 }}>{cedis(money_out)}</b><span>money out</span></p>
      </div>
      <div className="card">
        <h2>Entries</h2>
        <div className="tablewrap"><table>
          <thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Recorded by</th><th scope="col" className="num">In</th><th scope="col" className="num">Out</th><th scope="col" className="num">Balance</th><th scope="col">Void</th></tr></thead>
          <tbody>
            <tr><td>{longDate(start)}</td><td>Opening balance</td><td /><td /><td /><td className="num">{cedis(opening)}</td><td /></tr>
            {entries.map((e, i) => (
              <tr key={e.id} className={e.voided_at ? "voided" : undefined}>
                <td>{longDate(e.entry_date)}</td>
                <td><span className="strike">{e.description}</span>{e.voided_at && <><br /><small>Voided by {name.get(e.voided_by) ?? "a former officer"}: {e.void_reason}</small></>}</td>
                <td>{name.get(e.recorded_by) ?? "A former officer"}</td>
                <td className="num strike">{e.kind === "income" && cedis(e.amount_pesewas)}</td>
                <td className="num strike">{e.kind === "expense" && cedis(e.amount_pesewas)}</td>
                <td className="num">{e.voided_at ? "" : cedis(balances[i])}</td>
                <td>{!e.voided_at && <details><summary aria-label={`Void ${e.description}`}>Void</summary><form action={voidEntry} className="stack tight"><Hidden id={e.id} month={month} /><input name="reason" required maxLength={200} placeholder="Why?" aria-label="Reason" /><button className="btn btn-small btn-line">Void this entry</button></form></details>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="muted">Entries can be voided but not edited or deleted, so there is always a record.</p>
      </div>
      <div className="grid">
        <form action={addEntry} className="card">
          <h2>Add an entry</h2>
          <div className="pair">
            <Field label="Date"><input name="entry_date" type="date" required defaultValue={month === today().slice(0, 7) ? today() : start} /></Field>
            <Field label="Type"><select name="kind"><option value="income">Money in</option><option value="expense">Money out</option></select></Field>
          </div>
          <Field label="Description"><input name="description" required maxLength={200} /></Field>
          <Field label="Amount in cedis"><input name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
          <div className="pair">
            <Field label="Dues from" hint="Only for a dues payment"><select name="dues_member_id" defaultValue=""><option value="">Not dues</option>{people.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}</select></Field>
            <Field label="Dues year"><input name="dues_year" type="number" min={2000} max={2100} defaultValue={y} /></Field>
          </div>
          <button className="btn">Add entry</button>
        </form>
        <div className="card">
          <h2>Dues for {y}</h2>
          <form action={setDuesRate} className="row"><Hidden year={String(y)} /><Field label="Yearly dues in cedis"><input name="amount" inputMode="decimal" required defaultValue={due ? due / 100 : ""} /></Field><button className="btn btn-line" style={{ alignSelf: "flex-end" }}>Save</button></form>
          {people.length ? <ul className="list">{people.map((p) => { const x = paidBy.get(p.id) ?? 0; return <li key={p.id}><b>{p.first_name} {p.last_name}</b><span>{cedis(x)} paid{due ? (x >= due ? ", complete" : `, ${cedis(due - x)} left`) : ""}</span></li>; })}</ul> : <Empty>No members yet.</Empty>}
        </div>
      </div>
    </Office>
  );
}
