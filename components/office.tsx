import Link from "next/link";
import type { ReactNode } from "react";
import { requireExecutive } from "@/lib/session";
import { Icon } from "./icon";
import { Tabs, type Place } from "./tabs";
import { Logos, Notice, type Search } from "./ui";

type Me = Awaited<ReturnType<typeof requireExecutive>>;

/** What this person can add, for the plus button. */
export const quickFor = (me: Me): Place[] => [
  ["/office/programmes?add=programme", "Add a programme", "calendar"],
  ["/office/members?add=member", "Add a member", "person"],
  ["/office/challenges?add=challenge", "Add a challenge", "trophy"],
  ...(me.can("shop_finances") || me.can("shop_manager") ? [[me.can("shop_finances") ? "/office/shop/money?add=sales" : "/office/shop?add=sales", "Record shop sales", "till"] as Place] : []),
  ...(me.can("fellowship_finances") ? [["/office/finances?add=money", "Record money", "coins"] as Place] : []),
];

/** The same on the Overview of a computer, which has no plus button. */
export const QuickActions = ({ me }: { me: Me }) => (
  <nav className="quick wide-only" aria-label="Quick actions">{quickFor(me).map(([href, t, i]) => <Link key={href} href={href}><Icon of={i} /><span>{t}</span></Link>)}</nav>
);

export async function Office({ title, intro, action, current, search, children }: { title: string; intro?: ReactNode; action?: ReactNode; current: string; search?: Search; children: ReactNode }) {
  const me = await requireExecutive();
  const nav: Place[] = [
    ["/office", "Overview", "home"], ["/office/members", "Members", "people"], ["/office/programmes", "Programmes", "calendar"], ["/office/challenges", "Challenges", "trophy"], ["/office/pages", "Public pages", "page"], ["/office/shop", "Shop", "bag"],
    ...(me.can("shop_finances") ? [["/office/shop/money", "Shop finances", "till"] as Place] : []),
    ...(me.can("fellowship_finances") ? [["/office/finances", "Finances", "coins"] as Place] : []),
    ...(me.admin ? [["/office/access", "Roles and access", "key"] as Place] : []),
  ];
  return (
    <div className="office">
      <div className="side">
        <Link href="/" className="brand"><Logos size={40} fold /><span>Bethel NA MYF</span></Link>
        <nav aria-label="Executive area">
          {nav.map(([href, t, i]) => <Link key={href} href={href} aria-current={current === href ? "page" : undefined}><Icon of={i} />{t}</Link>)}
          <Link href="/member"><Icon of="person" />My area</Link>
        </nav>
        <Link href="/member" className="side-me" aria-label="My area">{me.member?.first_name[0] ?? <Icon of="person" />}</Link>
      </div>
      <main id="main">
        <div className="spread"><div className="stack tight"><h1>{title}</h1>{intro && <p className="muted">{intro}</p>}</div>{action}</div>
        {search && <Notice search={search} />}
        {children}
      </main>
      <Tabs places={nav.slice(0, 3)} quick={quickFor(me)} more={[...nav.slice(3), ["/member", "My area", "person"], ["/", "Public site", "globe"]]} />
    </div>
  );
}
