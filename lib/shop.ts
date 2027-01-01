import "server-only";
import type { Sale } from "@/components/shop-sales";
import { rows } from "./db";
import type { Product, ShopSettings } from "./types";

/** Products with their sizes. Visitors get only those on the shop; a shop manager gets all of them. */
export const productsNow = (listedOnly: boolean, most = 200) => rows<Product>`
  select p.*, (select coalesce(json_agg(json_build_object('id', o.id, 'label', o.label, 'stock', o.stock) order by o.position, o.label), '[]')
    from product_options o where o.product_id = p.id) as options
  from products p where p.listed or not ${listedOnly} order by p.position, p.created_at limit ${most}`;

export const shopSettings = async () => (await rows<ShopSettings>`select open, pickup_note, hold_days, momo_number, momo_name from shop_settings`)[0];

/** Sales written down by hand, newest first: those between two dates, or the latest few. */
export const salesNow = (from = "2000-01-01", to = "2999-12-31", most = 200) => rows<Sale>`
  select s.*, (select coalesce(json_agg(json_build_object('name', i.name, 'label', i.label, 'quantity', i.quantity) order by i.name, i.label), '[]')
    from shop_sale_items i where i.sale_id = s.id) as items
  from shop_sales s where entry_date between ${from} and ${to} order by entry_date desc, recorded_at desc limit ${most}`;

/** Order BM-1001, as people see it. */
export const orderNo = (n: number) => `BM-${n}`;
