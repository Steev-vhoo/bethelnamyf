import "server-only";
import { rows } from "./db";
import type { Product, ShopSettings } from "./types";

/** Products with their sizes. Visitors get only those on the shop; a shop manager gets all of them. */
export const productsNow = (listedOnly: boolean, most = 200) => rows<Product>`
  select p.*, (select coalesce(json_agg(json_build_object('id', o.id, 'label', o.label, 'stock', o.stock) order by o.position, o.label), '[]')
    from product_options o where o.product_id = p.id) as options
  from products p where p.listed or not ${listedOnly} order by p.position, p.created_at limit ${most}`;

export const shopSettings = async () => (await rows<ShopSettings>`select open, pickup_note, hold_days, momo_number, momo_name from shop_settings`)[0];

/** Order BM-1001, as people see it. */
export const orderNo = (n: number) => `BM-${n}`;
