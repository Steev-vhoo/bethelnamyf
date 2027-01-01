import Link from "next/link";
import { Icon } from "@/components/icon";
import { addProduct, moveOrder, removeProduct, saveProduct, saveShop } from "@/app/actions";
import { Reach } from "@/components/face";
import { Office } from "@/components/office";
import { OfficeListings, PARTS, type Row, type Seller } from "@/components/office-listings";
import { PhotoInput } from "@/components/photo-input";
import { Sheet } from "@/components/sheet";
import { SalesForm, SalesList } from "@/components/shop-sales";
import { Photo } from "@/components/society";
import { Check, Empty, Field, Hidden, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { cedis, longDate } from "@/lib/format";
import { KINDS } from "@/lib/listings";
import { requireExecutive } from "@/lib/session";
import { orderNo, productsNow, salesNow, shopSettings } from "@/lib/shop";
import type { Order, Product } from "@/lib/types";

export const metadata = { title: "Shop" };

const PART_ICON = { item: "bag", business: "page", service: "people" } as const;
const STATUS = { new: "New", ready: "Ready", collected: "Collected", cancelled: "Cancelled" };

function Sizes({ p, spare }: { p?: Product; spare: number }) {
  return (
    <fieldset className="stack tight"><legend>Sizes or types, and how many you have</legend>
      <p className="muted small">Sold only one way? Leave the size empty and fill in one number.</p>
      {p?.options.map((o) => (
        <div key={o.id} className="size-row"><Hidden option_id={o.id} was={String(o.stock)} />
          <input name="label" defaultValue={o.label} maxLength={30} placeholder="One size" aria-label="Size or type" /><input name="stock" type="number" min={0} max={9999} required defaultValue={o.stock} aria-label={`How many${o.label ? `, ${o.label}` : ""}`} /></div>
      ))}
      {Array.from({ length: spare }, (_, i) => (
        <div key={i} className="size-row"><Hidden option_id="" was="0" />
          <input name="label" maxLength={30} placeholder={p ? "Another size" : ["Size, such as M", "L", "XL"][i] ?? "Another size"} aria-label="Size or type" /><input name="stock" type="number" min={0} max={9999} required={!p && i === 0} placeholder="How many" aria-label="How many" /></div>
      ))}
    </fieldset>
  );
}

const ProductFields = ({ p, position }: { p?: Product; position: number }) => (
  <>
    <Field label="Name"><input name="name" required maxLength={80} defaultValue={p?.name} placeholder="MYF T-shirt" /></Field>
    <Field label="Short description"><input name="about" maxLength={300} defaultValue={p?.about ?? ""} /></Field>
    <div className="pair">
      <Field label="Price in cedis"><input name="price" inputMode="decimal" required placeholder="0.00" defaultValue={p ? (p.price_pesewas / 100).toFixed(2) : ""} /></Field>
      <Field label="Order" hint="1 shows first"><input name="position" type="number" min={1} max={99} defaultValue={position} /></Field>
    </div>
    <Sizes p={p} spare={p ? 2 : 5} />
    <Field label={p?.picture_id ? "New photo" : "Photo"} hint={p?.picture_id ? "Leave empty to keep this one" : "Of the item. If a person is in it, ask them first"}><PhotoInput /></Field>
    <Check name="listed" checked={p?.listed ?? true}>Show it in the shop</Check>
  </>
);

const Step = ({ o, step, children, plain }: { o: Order; step: string; children: string; plain?: boolean }) => (
  <form action={moveOrder}><Hidden id={o.id} step={step} /><button className={`btn btn-small ${plain ? "btn-line" : ""}`} aria-label={`${children}: ${orderNo(o.number)}`}>{children}</button></form>
);

function OrderRow({ o }: { o: Order }) {
  const open = o.status === "new" || o.status === "ready";
  return (
    <li className="order-row">
      <div className="grow">
        <h3>{orderNo(o.number)}, {o.name}</h3>
        <p>{o.items.map((i) => `${i.quantity} × ${i.name}${i.label && `, ${i.label}`}`).join("; ")}</p>
        <p className="muted small">{longDate(o.created_at)}</p>
        <p className="contact-phone">{o.phone} <Reach phone={o.phone} name={o.name} /></p>
        {open && !o.paid_at && o.momo_ref && <p className="small"><b>Says they paid by mobile money, ID {o.momo_ref}.</b> Check the money has arrived before you press Mark as paid.</p>}
      </div>
      <div className="row">
        <b>{cedis(o.total_pesewas)}</b>
        <span className={`badge ${o.paid_at ? "" : "badge-wait"}`}>{o.paid_at ? "Paid" : o.pay_by === "momo" ? "Mobile money, not checked" : "Pays on pickup"}</span>
        <span className="badge">{STATUS[o.status]}</span>
      </div>
      {open && (
        <div className="row order-steps">
          {o.status === "new" && <Step o={o} step="ready">Mark as ready</Step>}
          {o.paid_at ? <Step o={o} step="collected">Mark as collected</Step> : <Step o={o} step="paid">Mark as paid</Step>}
          <details><summary><Icon of="more" />More</summary><div className="row">
            {o.paid_at && <Step o={o} step="unpaid" plain>Not paid after all</Step>}
            <Step o={o} step="cancelled" plain>Cancel this order</Step>
            {o.paid_at && <p className="small">Give the money back before you cancel a paid order.</p>}
          </div></details>
        </div>
      )}
    </li>
  );
}

export default async function OfficeShop({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  const asked = (await searchParams).part, part = PARTS.find((p) => p === asked) ?? "item";
  const [all, sellers] = await Promise.all([
    rows<Row>`select l.*, m.first_name || ' ' || m.last_name as seller from listings l join members m on m.id = l.member_id order by l.created_at`,
    rows<Seller>`select id, first_name || ' ' || last_name as name from members where status in ('active', 'away') order by first_name, last_name`,
  ]);
  return (
    <Office title="Shop" intro="Everything on the shop page: items sold, businesses available and services rendered." current="/office/shop" search={searchParams}>
      <nav aria-label="Parts of the shop" className="parts">
        {PARTS.map((p) => {
          const n = all.filter((l) => l.kind === p && l.status === "waiting").length;
          return <Link key={p} href={p === "item" ? "/office/shop" : `/office/shop?part=${p}`} aria-current={p === part ? "page" : undefined}><Icon of={PART_ICON[p]} />{KINDS[p].many}{n > 0 && <span>{n} to check</span>}</Link>;
        })}
      </nav>
      {part === "item" && me.can("shop_manager") && <Fellowship superAdmin={me.superAdmin} me={me.userId} voidAll={me.can("shop_finances")} />}
      <OfficeListings key={part} kind={part} all={all} sellers={sellers} mine={me.member?.id} />
      {part === "item" && !me.can("shop_manager") && <p className="muted">The fellowship’s own products and orders are open only to shop managers. A super admin can add you in Roles and access.</p>}
    </Office>
  );
}

/** The fellowship's own products, and the orders for them. */
async function Fellowship({ superAdmin, me, voidAll }: { superAdmin: boolean; me: string; voidAll: boolean }) {
  await rows`select release_old_orders()`;
  const [orders, products, shop, sales] = await Promise.all([
    rows<Order>`select o.*, (select json_agg(i order by i.name, i.label) from order_items i where i.order_id = o.id) as items from orders o
      where status in ('new', 'ready') or id in (select id from orders where status in ('collected', 'cancelled') order by number desc limit 30) order by number`,
    productsNow(false),
    shopSettings(),
    salesNow(undefined, undefined, 8),
  ]);
  const open = orders.filter((o) => o.status === "new" || o.status === "ready");
  const past = orders.filter((o) => !open.includes(o)).reverse();
  return (
    <>
      <div className="card">
        <h2><Icon of="bag" />Open orders</h2>
        {!shop.open && <p><b>The shop is closed, so nobody can order the fellowship’s products.</b></p>}
        {open.length ? <ul className="list">{open.map((o) => <OrderRow key={o.id} o={o} />)}</ul> : <Empty>No orders waiting.</Empty>}
        {past.length > 0 && <details><summary><Icon of="down" />Finished orders, newest first</summary><ul className="list">{past.map((o) => <OrderRow key={o.id} o={o} />)}</ul></details>}
      </div>
      <div>
        <div className="card">
          <div className="spread"><h2><Icon of="till" />Latest sales in person</h2><Sheet name="sales" label="Record sales"><SalesForm products={products} from="shop" /></Sheet></div>
          <SalesList sales={sales} from="shop" mayVoid={(s) => voidAll || s.recorded_by === me} />
          {voidAll && <p><Link href="/office/shop/money" className="btn btn-small btn-line"><Icon of="till" />Open shop finances</Link></p>}
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <h2><Icon of="bag" />The fellowship’s products</h2>
          {products.length ? <ul className="list">{products.map((p) => (
            <li key={p.id} className="person">
              {p.picture_id ? <Photo id={p.picture_id} alt="" className="round squared" /> : <span className="round squared noface" aria-hidden="true">{p.name[0]}</span>}
              <div><b>{p.name}</b>{!p.listed && <> <span className="badge">Hidden</span></>}<p className="muted small">{cedis(p.price_pesewas)}. {p.options.map((o) => `${o.label ? `${o.label}: ` : ""}${o.stock || "none"} left`).join(", ")}</p></div>
              <details key={JSON.stringify(p)}><summary aria-label={`Change ${p.name}`}><Icon of="pencil" />Change</summary>
                <form action={saveProduct} className="form"><Hidden id={p.id} /><ProductFields p={p} position={p.position} /><button className="btn">Save changes</button></form>
                <form action={removeProduct} className="stack tight start"><Hidden id={p.id} /><p className="muted small">To stop selling it for a while, untick Show it in the shop instead.</p><button className="btn btn-small btn-line" aria-label={`Remove ${p.name}`}>Remove for good</button></form>
              </details>
            </li>
          ))}</ul> : <Empty>Nothing for sale yet.</Empty>}
          <details><summary><Icon of="plus" />Add a product</summary><form action={addProduct} className="form"><ProductFields position={products.length + 1} /><button className="btn">Add product</button></form></details>
        </div>
        <div className="card">
          <h2><Icon of="info" />How people buy</h2>
          {superAdmin ? (
            <form action={saveShop} className="form">
              <Field label="Where and when to collect"><input name="pickup_note" required maxLength={200} defaultValue={shop.pickup_note} /></Field>
              <Field label="Days to keep an unpaid order" hint="Then it is cancelled and goes back on sale"><input name="hold_days" type="number" min={1} max={90} required defaultValue={shop.hold_days} /></Field>
              <Field label="Mobile money number" hint="Leave both empty to take payment on pickup only"><input name="momo_number" type="tel" pattern="[0-9 +]{9,20}" defaultValue={shop.momo_number ?? ""} /></Field>
              <Field label="Name on that number" hint="Buyers check this before they send"><input name="momo_name" maxLength={80} defaultValue={shop.momo_name ?? ""} /></Field>
              <Check name="open" checked={shop.open}>The shop is open for orders</Check>
              <button className="btn">Save</button>
            </form>
          ) : (
            <><p><b>Collect:</b> {shop.pickup_note}</p><p><b>Unpaid orders are kept for:</b> {shop.hold_days} days</p><p><b>Mobile money:</b> {shop.momo_number ? `${shop.momo_number}, ${shop.momo_name}` : "not set up"}</p><p className="muted">Only a super admin can change these.</p></>
          )}
        </div>
      </div>
    </>
  );
}
