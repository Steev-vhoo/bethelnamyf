"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { placeOrder } from "@/app/actions";
import { cedis } from "@/lib/format";
import type { Product, ShopSettings } from "@/lib/types";
import { useBasket } from "./basket";
import { Goods } from "./goods";
import { Field, Hidden } from "./ui";

const MOST = 10;

function Order({ total }: { total: number }) {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Placing your order…" : `Place order, ${cedis(total)}`}</button>;
}

function Pick({ p, inBasket, add }: { p: Product; inBasket: (id: string) => number; add: (id: string) => void }) {
  const [chosen, setChosen] = useState(() => (p.options.find((o) => o.stock) ?? p.options[0])?.id);
  const o = p.options.find((x) => x.id === chosen);
  if (!p.options.some((x) => x.stock)) return <p className="badge">Sold out</p>;
  const full = !o || inBasket(o.id) >= Math.min(o.stock, MOST);
  return (
    <>
      {p.options.length > 1 && (
        <fieldset className="sizes"><legend>Size or type</legend>
          {p.options.map((x) => <label key={x.id}><input type="radio" name={`size-${p.id}`} checked={x.id === chosen} disabled={!x.stock} onChange={() => setChosen(x.id)} /><span>{x.label || "One size"}</span></label>)}
        </fieldset>
      )}
      {o && o.stock > 0 && o.stock <= 3 && <p className="small"><b>Only {o.stock} left</b></p>}
      <button type="button" className="btn btn-small" disabled={full} onClick={() => o && add(o.id)} aria-label={`Add to basket: ${p.name}${o?.label ? `, ${o.label}` : ""}`}>{full ? "All in your basket" : "Add to basket"}</button>
    </>
  );
}

export function ShopFloor({ products, shop, name, phone }: { products: Product[]; shop: ShopSettings; name: string; phone: string }) {
  const { basket, set } = useBasket();
  // Only what is still for sale, and no more than we have.
  const lines = products.flatMap((p) => p.options.map((o) => ({ p, o, n: Math.min(Number(basket?.lines[o.id]) || 0, o.stock, MOST) }))).filter((l) => l.n > 0);
  const total = lines.reduce((sum, l) => sum + l.n * l.p.price_pesewas, 0);
  const count = lines.reduce((sum, l) => sum + l.n, 0);
  const inBasket = (id: string) => lines.find((l) => l.o.id === id)?.n ?? 0;
  return (
    <div className="floor">
      <Goods products={products}>{(p) => shop.open && <Pick p={p} inBasket={inBasket} add={(id) => set(id, inBasket(id) + 1)} />}</Goods>
      <section className="panel basket" id="basket" aria-labelledby="basket-title">
        <h2 id="basket-title">Your basket</h2>
        <p className="sr" role="status">{count ? `${count} in your basket, ${cedis(total)}` : ""}</p>
        {!shop.open ? <p>The shop is closed for now. Please come back soon.</p> : !lines.length ? <p className="muted">Nothing here yet. Add something you like.</p> : (
          <>
            <ul className="list">
              {lines.map(({ p, o, n }) => {
                const what = p.name + (o.label ? `, ${o.label}` : "");
                return (
                  <li key={o.id}>
                    <div><b>{what}</b><p className="muted small">{cedis(p.price_pesewas * n)}</p></div>
                    <div className="count-by">
                      <button type="button" onClick={() => set(o.id, n - 1)} aria-label={`One less: ${what}`}>−</button>
                      <b>{n}</b>
                      <button type="button" onClick={() => set(o.id, n + 1)} disabled={n >= Math.min(o.stock, MOST)} aria-label={`One more: ${what}`}>+</button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="spread total"><b>Total</b><b>{cedis(total)}</b></p>
            <form action={placeOrder} className="form">
              <Hidden order_id={basket!.id} lines={JSON.stringify(Object.fromEntries(lines.map((l) => [l.o.id, l.n])))} total={String(total)} />
              <Field label="Your name"><input name="name" required maxLength={80} autoComplete="name" defaultValue={name} /></Field>
              <Field label="Phone number" hint="So we can reach you about this order"><input name="phone" type="tel" required minLength={7} maxLength={20} autoComplete="tel" defaultValue={phone} /></Field>
              <fieldset className="ways"><legend>How will you pay?</legend>
                <label><input type="radio" name="pay_by" value="pickup" defaultChecked /><span>When I collect it</span></label>
                {shop.momo_number && <label><input type="radio" name="pay_by" value="momo" /><span>Mobile money. We’ll show you the number next.</span></label>}
              </fieldset>
              <p className="small"><b>Collect:</b> {shop.pickup_note}</p>
              <Order total={total} />
            </form>
          </>
        )}
      </section>
      {count > 0 && <a href="#basket" className="btn btn-dark basket-jump">Basket: {count}, {cedis(total)}</a>}
    </div>
  );
}
