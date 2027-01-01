import { Icon } from "@/components/icon";
import { addEntry, setDuesRate, voidEntry } from "@/app/actions";
import { Office } from "@/components/office";
import { MonthPick } from "@/components/month-pick";
import { Sheet } from "@/components/sheet";
import { Empty, Field, Hidden, one, type Search } from "@/components/ui";
import { MONTHS, cedis, longDate, today } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Entry, Member } from "@/lib/types";
import { rows } from "@/lib/db";

const USUAL = ["Sunday offering", "Dues", "Donation", "Welfare contribution", "From the shop", "Opening balance", "Transport", "Refreshments", "Printing", "Welfare support"];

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
  const [[sums], entries, people, paid, [rate]] = await Promise.all([
    rows<{ opening: number; money_in: number; money_out: number }>`select * from finance_month(${start})`,
    rows<Entry>`select * from finance_entries where entry_date between ${start} and ${end} order by entry_date, recorded_at`,
    rows<Member>`select * from members where status in ('active', 'away') order by first_name, last_name`,
    rows<{ member_id: string; paid_pesewas: number }>`select * from dues_paid(${y})`,
    rows<{ amount_pesewas: number }>`select amount_pesewas from dues_rates where year = ${y}`,
  ]);
  const { opening, money_in, money_out } = sums;
  const name = new Map(people.map((p) => [p.user_id, `${p.first_name} ${p.last_name}`]));
  const paidBy = new Map(paid.map((p) => [p.member_id, p.paid_pesewas]));
  const due = rate?.amount_pesewas;
  const balances = entries.reduce<number[]>((acc, e) => [...acc, (acc.at(-1) ?? opening) + (e.voided_at ? 0 : e.kind === "income" ? e.amount_pesewas : -e.amount_pesewas)], []);
  return (
    <Office title="Fellowship finances" intro={`${MONTHS[m - 1]} ${y}`} current="/office/finances" search={searchParams}
      action={<div className="row"><Sheet name="money" label="Record money"><form action={addEntry} className="card">
          <h2>Record money in or out</h2>
          <p className="muted">For money collected or spent anywhere: in church, by mobile money or at a programme.</p>
          <div className="pair">
            <Field label="Date"><input name="entry_date" type="date" required defaultValue={month === today().slice(0, 7) ? today() : start} /></Field>
            <Field label="Type"><select name="kind"><option value="income">Money in</option><option value="expense">Money out</option></select></Field>
          </div>
          <Field label="Description"><input name="description" required maxLength={200} list="usual" placeholder="Sunday offering" /></Field>
          <Field label="Amount in cedis"><input name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
          <div className="pair">
            <Field label="Dues from" hint="Only for a dues payment"><select name="dues_member_id" defaultValue=""><option value="">Not dues</option>{people.map((p) => <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>)}</select></Field>
            <Field label="Dues year"><input name="dues_year" type="number" min={2000} max={2100} defaultValue={y} /></Field>
          </div>
          <datalist id="usual">{USUAL.map((u) => <option key={u} value={u} />)}</datalist>
          <button className="btn">Add entry</button>
        </form></Sheet><MonthPick month={month} now={today().slice(0, 7)} path="/office/finances" /></div>}>
      <div className="grid money">
        <p className="card stat indigo"><Icon of="coins" /><b>{cedis(opening + money_in - money_out)}</b><span>balance at the end of the month</span></p>
        <p className="card stat"><Icon of="low" /><b>{cedis(money_in)}</b><span>money in</span></p>
        <p className="card stat"><Icon of="up" /><b>{cedis(money_out)}</b><span>money out</span></p>
      </div>
      <div className="card">
        <h2><Icon of="note" />Entries</h2>
        <div className="tablewrap"><table className="cards money-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Recorded by</th><th scope="col" className="num">In</th><th scope="col" className="num">Out</th><th scope="col" className="num">Balance</th><th scope="col">Void</th></tr></thead>
          <tbody>
            <tr><td>{longDate(start)}</td><td>Opening balance</td><td /><td /><td /><td className="num first">{cedis(opening)}</td><td /></tr>
            {entries.map((e, i) => (
              <tr key={e.id} className={e.voided_at ? "voided" : undefined}>
                <td>{longDate(e.entry_date)}</td>
                <td><span className="strike">{e.description}</span>{e.voided_at && <><br /><small>Voided by {name.get(e.voided_by) ?? "a former officer"}: {e.void_reason}</small></>}</td>
                <td>{name.get(e.recorded_by) ?? "A former officer"}</td>
                <td className="num strike" data-sign="+">{e.kind === "income" && cedis(e.amount_pesewas)}</td>
                <td className="num strike" data-sign="−">{e.kind === "expense" && cedis(e.amount_pesewas)}</td>
                <td className="num after">{e.voided_at ? "" : cedis(balances[i])}</td>
                <td>{!e.voided_at && <details><summary aria-label={`Void ${e.description}`}><Icon of="ban" />Void</summary><form action={voidEntry} className="stack tight"><Hidden id={e.id} month={month} /><input name="reason" required maxLength={200} placeholder="Why?" aria-label="Reason" /><button className="btn btn-small btn-line">Void this entry</button></form></details>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="muted">Entries can be voided but not edited or deleted, so there is always a record.</p>
      </div>
        <div className="card">
          <h2>Dues for {y}</h2>
          <form action={setDuesRate} className="row"><Hidden year={String(y)} /><Field label="Yearly dues in cedis"><input name="amount" inputMode="decimal" required defaultValue={due ? due / 100 : ""} /></Field><button className="btn btn-line" style={{ alignSelf: "flex-end" }}>Save</button></form>
          {people.length ? <details><summary><Icon of="down" />Who has paid</summary><ul className="list">{people.map((p) => { const x = paidBy.get(p.id) ?? 0; return <li key={p.id}><b>{p.first_name} {p.last_name}</b><span>{cedis(x)} paid{due ? (x >= due ? ", complete" : `, ${cedis(due - x)} left`) : ""}</span></li>; })}</ul></details> : <Empty>No members yet.</Empty>}
        </div>
    </Office>
  );
}
