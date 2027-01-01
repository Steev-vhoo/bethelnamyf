import { Icon } from "./icon";
import { randomUUID } from "node:crypto";
import { recordSales, voidSales } from "@/app/actions";
import { cedis, longDate, today, weekday } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Empty, Field, Hidden } from "./ui";

export type Sale = {
  id: string; entry_date: string; covers: "day" | "week"; note: string | null; amount_pesewas: number; recorded_by: string;
  voided_at: string | null; void_reason: string | null; items: { name: string; label: string; quantity: number }[];
};

/** Today if it is a Sunday, or else the one before. */
const lastSunday = () => {
  const d = new Date(`${today()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
};

/** Writing down what the shop sold in person. from is the page to come back to. */
export function SalesForm({ products, from }: { products: Product[]; from: "shop" | "money" }) {
  return (
    <form action={recordSales} className="card">
      <Hidden id={randomUUID()} from={from} />
      <h2>Record shop sales</h2>
      <p className="muted">For what you sold in person. Leave out orders made on the site: they’re added when you mark them as paid.</p>
      <div className="pair">
        <Field label="Date" hint="The last Sunday, unless you change it"><input name="entry_date" type="date" required max={today()} defaultValue={lastSunday()} /></Field>
        <Field label="These are the sales for"><select name="covers"><option value="day">That day</option><option value="week">The week up to that day</option></select></Field>
      </div>
      {products.length > 0 && (
        <fieldset className="stack tight"><legend>How many of each were sold</legend>
          <p className="muted small">They come off your stock. Skip this if you only know the total.</p>
          {products.flatMap((p) => p.options.map((o) => {
            const what = p.name + (o.label && `, ${o.label}`);
            return <label key={o.id} className="sold-row"><span><b>{what}</b><small>{cedis(p.price_pesewas)}, {o.stock || "none"} left</small></span><input name={`sold-${o.id}`} type="number" inputMode="numeric" min={0} max={9999} placeholder="0" aria-label={`Sold: ${what}`} /></label>;
          }))}
        </fieldset>
      )}
      <Field label="Money collected, in cedis" hint={products.length ? "Leave empty to work it out from the prices" : undefined}><input name="collected" inputMode="decimal" required={!products.length} placeholder="0.00" /></Field>
      <Field label="Note, if you need one"><input name="note" maxLength={200} placeholder="After the joint service" /></Field>
      <button className="btn">Record sales</button>
    </form>
  );
}

/** mayVoid is everyone's records for a finance officer, and their own for a manager. */
export const SalesList = ({ sales, from, month = "", mayVoid }: { sales: Sale[]; from: "shop" | "money"; month?: string; mayVoid: (s: Sale) => boolean }) => sales.length ? (
  <ul className="list">{sales.map((s) => (
    <li key={s.id} className={s.voided_at ? "voided" : undefined}>
      <div className="grow">
        <h3>{s.covers === "week" ? "Week up to " : ""}{weekday(s.entry_date)} {longDate(s.entry_date)}</h3>
        {s.items.length > 0 && <p>{s.items.map((i) => `${i.quantity} × ${i.name}${i.label && `, ${i.label}`}`).join("; ")}</p>}
        {s.note && <p className="muted small">{s.note}</p>}
        {s.voided_at && <p className="small">Voided: {s.void_reason}</p>}
      </div>
      <b className="strike">{cedis(s.amount_pesewas)}</b>
      {!s.voided_at && mayVoid(s) && <details><summary aria-label={`Void the sales for ${longDate(s.entry_date)}`}><Icon of="ban" />Void</summary><form action={voidSales} className="stack tight"><Hidden id={s.id} from={from} month={month} /><input name="reason" required maxLength={200} placeholder="Why?" aria-label="Reason" /><button className="btn btn-small btn-line">Void and put the stock back</button></form></details>}
    </li>
  ))}</ul>
) : <Empty>None recorded yet.</Empty>;
