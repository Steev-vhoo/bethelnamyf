import Link from "next/link";
import { Art, Edge } from "@/components/art";
import { ListingCard } from "@/components/listing-card";
import { Motion, PauseMotion } from "@/components/motion";
import { ShopFloor } from "@/components/shop-floor";
import { Site } from "@/components/site";
import { Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { KINDS } from "@/lib/listings";
import { getMe } from "@/lib/session";
import { productsNow, shopSettings } from "@/lib/shop";
import type { Listing } from "@/lib/types";

export const metadata = { title: "Shop" };

const PARTS = [["item", "items", "yellow"], ["business", "businesses", "gold"], ["service", "services", "blue"]] as const;

export default async function Shop({ searchParams }: { searchParams: Search }) {
  await rows`select release_old_orders()`; // First, so the stock below is up to date.
  const [me, products, shop, listings] = await Promise.all([getMe(), productsNow(true), shopSettings(), rows<Listing & { seller: string }>`select * from shop_listings()`]);
  const m = me?.member;
  return (
    <Site current="/shop">
      <Motion />
      <div className="home">
        <section className="night masthead">
          <Art of="shell" /><PauseMotion />
          <div className="wrap stack"><h1>The MYF <span>shop</span></h1><p className="lead">Buy from our members, support their businesses and find someone who can help.</p></div>
        </section>
        <Edge to="white" />
        <section className="section wrap stack">
          <Notice search={searchParams} />
          <nav aria-label="Shop sections" className="doors">
            {PARTS.map(([k, at, tone]) => <a key={k} href={`#${at}`} className={`door door-${tone}`}><b>{KINDS[k].many}</b><span>{KINDS[k].about}</span></a>)}
          </nav>
        </section>
        {PARTS.map(([k, at], i) => {
          const here = listings.filter((l) => l.kind === k), goods = k === "item" && products.length > 0;
          return (
            <section key={k} id={at} className={`section shelf ${i % 2 ? "" : "mist"}`}>
              <div className="wrap stack">
                <div><h2 className="big">{KINDS[k].many}</h2><p className="lead">{KINDS[k].about}</p></div>
                {here.length > 0 && <ul className="goods">{here.map((l, n) => <ListingCard key={l.id} l={l} n={n + i} />)}</ul>}
                {goods && <>{here.length > 0 && <h3>From the fellowship</h3>}<ShopFloor products={products} shop={shop} name={m ? `${m.first_name} ${m.last_name}` : ""} phone={m?.phone ?? ""} /></>}
                {!here.length && !goods && <p>Nothing here yet. {me?.approved ? "Yours could be the first." : "Our members will add theirs soon."}</p>}
              </div>
            </section>
          );
        })}
        <section className="section wrap">
          <div className="panel gold call">
            <Art of="chain" />
            <div className="stack start"><h2 className="big">Are you a member?</h2><p className="lead">Show the church what you sell, run or do. It’s free.</p><Link href={me ? "/member/listings" : "/sign-in"} className="btn btn-dark">{me ? "Add yours" : "Sign in to add yours"}</Link></div>
          </div>
        </section>
      </div>
    </Site>
  );
}
