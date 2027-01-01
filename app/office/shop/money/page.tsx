import { Icon } from "@/components/icon";
import { addShopCost, voidShopCost } from "@/app/actions";
import { Office } from "@/components/office";
import { MonthPick } from "@/components/month-pick";
import { Sheet } from "@/components/sheet";
import { SalesForm, SalesList } from "@/components/shop-sales";
import { Empty, Field, Hidden, one, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { MONTHS, cedis, longDate, today } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { productsNow, salesNow } from "@/lib/shop";

export const metadata = { title: "Shop finances" };
const KIND = { cost: "Cost", transfer: "To the fellowship", income: "Money in" };
type Cost = { id: string; entry_date: string; description: string; kind: "cost" | "transfer" | "income"; amount_pesewas: number; voided_at: string | null; void_reason: string | null };

export default async function ShopMoney({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  if (!me.can("shop_finances")) {
    return <Office title="Shop finances" current="/office/shop/money" search={searchParams}><div className="card"><h2>You don’t have access</h2><p>Shop finances are open only to people a super admin has named.</p></div></Office>;
  }
  const asked = one((await searchParams).month);
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) ? asked : today().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`, end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const [[s], costs, sellers, byHand, products] = await Promise.all([
    rows<{ opening: number; sales: number; refunds: number; costs: number; transfers: number; other: number }>`select * from shop_month(${start})`,
    rows<Cost>`select * from shop_costs where entry_date between ${start} and ${end} order by entry_date, recorded_at`,
    rows<{ name: string; sold: number; amount: number }>`select * from shop_sellers(${start})`,
    salesNow(start, end),
    productsNow(false),
  ]);
  const sales = s.sales - s.refunds;
  const cards: [number, string][] = [[sales, s.refunds ? `sales, after ${cedis(s.refunds)} given back` : "sales"], [s.costs, "costs"], ...(s.other ? [[s.other, "other money in"] as [number, string]] : []), [sales - s.costs, "profit this month"], [s.opening + sales + s.other - s.costs - s.transfers, "shop money at the end of the month"]];
  return (
    <Office title="Shop finances" intro={`${MONTHS[m - 1]} ${y}. Kept apart from fellowship money.`} current="/office/shop/money" search={searchParams}
      action={<div className="row"><Sheet name="sales" label="Record sales"><SalesForm products={products} from="money" /></Sheet><Sheet name="cost" label="Add a cost or other money" line><form action={addShopCost} className="card">
          <h2>Add a cost or other money</h2>
          <div className="pair">
            <Field label="Date"><input name="entry_date" type="date" required defaultValue={month === today().slice(0, 7) ? today() : start} /></Field>
            <Field label="Type"><select name="kind"><option value="cost">A cost, such as printing</option><option value="transfer">Given to the fellowship</option><option value="income">Other money in, such as what the shop already had</option></select></Field>
          </div>
          <Field label="Description"><input name="description" required maxLength={200} /></Field>
          <Field label="Amount in cedis"><input name="amount" inputMode="decimal" required placeholder="0.00" /></Field>
          <p className="muted small">When you give money to the fellowship, ask a finance officer to add it to Finances as money in.</p>
          <button className="btn">Add</button>
        </form></Sheet><MonthPick month={month} now={today().slice(0, 7)} path="/office/shop/money" /></div>}>
      <div className="grid grid-four money">{cards.map(([n, t]) => <p key={t} className={`card stat ${t.startsWith("shop money") ? "indigo" : ""}`}><Icon of={t.startsWith("sales") ? "till" : t === "costs" ? "up" : t.startsWith("shop") ? "coins" : t.startsWith("other") ? "low" : "trophy"} /><b>{cedis(n)}</b><span>{t}</span></p>)}</div>
      <div className="grid">
        <div className="card">
          <h2><Icon of="till" />Sales in person</h2>
          <SalesList sales={byHand} from="money" month={month} mayVoid={() => true} />
        </div>
        <div className="card">
          <h2><Icon of="bag" />What sold</h2>
          {sellers.length ? <ul className="list">{sellers.map((x) => <li key={x.name}><span><b>{x.name}</b>, {x.sold} sold</span><b>{cedis(x.amount)}</b></li>)}</ul> : <Empty>No items this month.</Empty>}
          <p className="muted">Orders on the site count once they’re marked as paid. The rest comes from the sales you record. Sales recorded only as a total aren’t listed here, but they’re in the sums above.</p>
        </div>
      </div>
      <div className="card">
        <h2><Icon of="coins" />Costs and other money</h2>
        {costs.length ? <div className="tablewrap"><table className="cards cost-table">
          <thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Type</th><th scope="col" className="num">Amount</th><th scope="col">Void</th></tr></thead>
          <tbody>{costs.map((c) => (
            <tr key={c.id} className={c.voided_at ? "voided" : undefined}>
              <td>{longDate(c.entry_date)}</td><td><span className="strike">{c.description}</span>{c.voided_at && <><br /><small>Voided: {c.void_reason}</small></>}</td>
              <td>{KIND[c.kind]}</td><td className="num strike" data-sign={c.kind === "income" ? "+" : "−"}>{cedis(c.amount_pesewas)}</td>
              <td>{!c.voided_at && <details><summary aria-label={`Void ${c.description}`}><Icon of="ban" />Void</summary><form action={voidShopCost} className="stack tight"><Hidden id={c.id} month={month} /><input name="reason" required maxLength={200} placeholder="Why?" aria-label="Reason" /><button className="btn btn-small btn-line">Void this entry</button></form></details>}</td>
            </tr>
          ))}</tbody>
        </table></div> : <Empty>Nothing this month.</Empty>}
      </div>
    </Office>
  );
}
