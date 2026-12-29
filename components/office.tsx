import Link from "next/link";
import type { ReactNode } from "react";
import { requireExecutive } from "@/lib/session";
import { Logos, Notice, type Search } from "./ui";

export async function Office({ title, intro, action, current, search, children }: { title: string; intro?: ReactNode; action?: ReactNode; current: string; search?: Search; children: ReactNode }) {
  const me = await requireExecutive();
  const nav = [
    ["/office", "Overview"], ["/office/members", "Members"], ["/office/programmes", "Programmes"], ["/office/challenges", "Challenges"], ["/office/pages", "Public pages"], ["/office/listings", "Members’ listings"],
    ...(me.can("shop_manager") ? [["/office/shop", "Shop orders"]] : []),
    ...(me.can("shop_finances") ? [["/office/shop/money", "Shop finances"]] : []),
    ...(me.can("fellowship_finances") ? [["/office/finances", "Finances"]] : []),
    ...(me.admin ? [["/office/access", "Roles and access"]] : []),
  ];
  return (
    <div className="office">
      <div className="side">
        <Link href="/" className="brand"><Logos size={40} fold /><span>Bethel NA MYF</span></Link>
        <nav aria-label="Executive area">
          {nav.map(([href, t]) => <Link key={href} href={href} aria-current={current === href ? "page" : undefined}>{t}</Link>)}
          <Link href="/member">My area</Link>
        </nav>
      </div>
      <main id="main">
        <div className="spread"><div className="stack tight"><h1>{title}</h1>{intro && <p className="muted">{intro}</p>}</div>{action}</div>
        {search && <Notice search={search} />}
        {children}
      </main>
    </div>
  );
}
