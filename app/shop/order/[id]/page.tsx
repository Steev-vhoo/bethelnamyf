import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sayPaid } from "@/app/actions";
import { EmptyBasket } from "@/components/basket";
import { Site } from "@/components/site";
import { Field, Hidden, Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { cedis, isId, longDate } from "@/lib/format";
import { orderNo, shopSettings } from "@/lib/shop";
import type { Receipt } from "@/lib/types";

// The address is the buyer's key to this order, so it is kept from search engines and other sites.
export const metadata: Metadata = { title: "Your order", robots: { index: false }, referrer: "no-referrer" };

export default async function Order({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const [[o], shop] = await Promise.all([rows<Receipt>`select * from see_order(${id})`, shopSettings()]);
  if (!o) notFound();
  const open = o.status === "new" || o.status === "ready";
  const says = { new: "We’ve got your order", ready: "Ready to collect", collected: "Collected. Thank you!", cancelled: "This order was cancelled" }[o.status];
  return (
    <Site current="/shop">
      <EmptyBasket id={id} />
      <section className="section wrap stack order">
        <Notice search={searchParams} />
        <p className="tag">Order {orderNo(o.number)}</p>
        <h1>{says}</h1>
        {open && <p className="lead"><b>Collect:</b> {shop.pickup_note}. Tell us your order number, {orderNo(o.number)}.</p>}
        {o.status === "cancelled" && <p className="lead">{o.paid ? "If you paid and haven’t had your money back, please speak to a Bethel MYF executive." : "Nothing is owed. You’re welcome to order again."}</p>}
        <div className="grid">
          <div className="panel">
            <h2>What you ordered</h2>
            <ul className="list">{o.items.map((i) => <li key={i.name + i.label}><span>{i.quantity} × {i.name}{i.label && `, ${i.label}`}</span><b>{cedis(i.price_pesewas * i.quantity)}</b></li>)}</ul>
            <p className="spread total"><b>Total</b><b>{cedis(o.total_pesewas)}</b></p>
            <p className="muted">Ordered {longDate(o.created_at)}</p>
          </div>
          {open && (
            <div className="panel yellow">
              {o.paid ? <><h2>Paid</h2><p>Thank you. There is nothing more to pay.</p></>
                : o.pay_by === "momo" && shop.momo_number ? (
                  <>
                    <h2>Pay by mobile money</h2>
                    <ol className="pay">
                      <li>Send <b>{cedis(o.total_pesewas)}</b> to <b>{shop.momo_number}</b>. Check that the name is <b>{shop.momo_name}</b>.</li>
                      <li>Use <b>{orderNo(o.number)}</b> as the reference.</li>
                      <li>Type the transaction ID from your message below.</li>
                    </ol>
                    {o.momo_ref && <p><b>You sent us {o.momo_ref}.</b> We’ll check it and mark your order as paid.</p>}
                    <form action={sayPaid} className="form"><Hidden id={id} />
                      <Field label="Transaction ID"><input name="reference" required minLength={4} maxLength={40} autoComplete="off" /></Field>
                      <button className="btn btn-dark">{o.momo_ref ? "Change the ID" : "I’ve paid"}</button>
                    </form>
                  </>
                ) : <><h2>Pay when you collect</h2><p>Please bring {cedis(o.total_pesewas)}.</p></>}
              {!o.paid && !o.momo_ref && <p>We’ll keep this for you until {longDate(o.hold_until)}. After that it goes back on sale.</p>}
            </div>
          )}
        </div>
        <p><b>Keep this page.</b> Save the link or take a screenshot. It’s how you check your order, so share it only with someone collecting for you.</p>
        <p><Link href="/shop" className="btn btn-line">Back to the shop</Link></p>
      </section>
    </Site>
  );
}
