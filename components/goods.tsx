import type { ReactNode } from "react";
import { cedis } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Art, type Drawing } from "./art";

const DRAWN: Drawing[] = ["shell", "arcs", "chain", "triangle"];

/** Things for sale. children is what goes under each one, such as the button. swipe puts them in a row that slides on a phone. */
export const Goods = ({ products, swipe, children }: { products: Product[]; swipe?: boolean; children: (p: Product) => ReactNode }) => (
  <ul className={swipe ? "goods swipe" : "goods"}>
    {products.map((p, i) => (
      <li key={p.id}>
        <div className={`good-top tone-${i % 4}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.picture_id ? <img src={`/photo/${p.picture_id}`} alt="" loading="lazy" /> : <Art of={DRAWN[i % 4]} />}
          <b className="price">{cedis(p.price_pesewas)}</b>
        </div>
        <h3>{p.name}</h3>
        {p.about && <p>{p.about}</p>}
        {children(p)}
      </li>
    ))}
  </ul>
);
