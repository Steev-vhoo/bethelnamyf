import { Art, Edge } from "@/components/art";
import { Motion, PauseMotion } from "@/components/motion";
import { ShopFloor } from "@/components/shop-floor";
import { Site } from "@/components/site";
import { Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { getMe } from "@/lib/session";
import { productsNow, shopSettings } from "@/lib/shop";

export const metadata = { title: "Shop" };

export default async function Shop({ searchParams }: { searchParams: Search }) {
  await rows`select release_old_orders()`; // First, so the stock below is up to date.
  const [me, products, shop] = await Promise.all([getMe(), productsNow(true), shopSettings()]);
  const m = me?.member;
  return (
    <Site current="/shop">
      <Motion />
      <div className="home">
        <section className="night masthead">
          <Art of="shell" /><PauseMotion />
          <div className="wrap stack"><h1>The MYF <span>shop</span></h1><p className="lead">Wear it, carry it, share it. Anyone can order, and you don’t need an account.</p></div>
        </section>
        <Edge to="white" />
        <section className="section wrap stack">
          <Notice search={searchParams} />
          {products.length
            ? <ShopFloor products={products} shop={shop} name={m ? `${m.first_name} ${m.last_name}` : ""} phone={m?.phone ?? ""} />
            : <div className="panel centre"><h2>Opening soon</h2><p>We’re getting the first items ready. Come back and see.</p></div>}
        </section>
      </div>
    </Site>
  );
}
