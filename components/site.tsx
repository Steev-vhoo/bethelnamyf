import Link from "next/link";
import type { ReactNode } from "react";
import { getMe } from "@/lib/session";
import { today } from "@/lib/format";
import type { SiteLink, Society } from "@/lib/types";
import { rows } from "@/lib/db";
import { Edge } from "./art";
import { BrandIcon } from "./brand-icon";
import { Directions } from "./society";
import { Tabs, type Place } from "./tabs";
import { Logos } from "./ui";

export async function Site({ current, children }: { current?: string; children: ReactNode }) {
  const [me, links, [home]] = await Promise.all([
    getMe(),
    rows<SiteLink>`select name, url from site_links`,
    rows<Society>`select * from societies where listed order by created_at limit 1`,
  ]);
  const url = (n: string) => links.find((l) => l.name === n)?.url;
  const nav = [["/", "Home"], ["/programmes", "Programmes"], ["/challenges", "Challenges"], ["/shop", "Shop"], ["/about", "About"], ...(me?.executive ? [["/office", "Executive area"]] : [])];
  return (
    <>
      <a href="#main" className="skip">Skip to the page</a>
      <header className={me ? "top top-in" : "top top-in top-out"}>
        <div className="wrap spread">
          <Link href="/" className="brand"><Logos fold /><span>Bethel NA MYF</span></Link>
          <nav aria-label="Main">
            {nav.map(([href, t]) => <Link key={href} href={href} className="navlink" aria-current={current === href ? "page" : undefined}>{t}</Link>)}
            {me ? <Link href="/member" className="btn btn-dark">My area</Link> : <Link href="/sign-in" className="btn btn-dark">Sign in</Link>}
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <Edge to="yellow" flip />
      <footer className="foot">
        <div className="wrap foot-cols">
          <div className="stack foot-brand">
            <Logos size={56} />
            <p className="society">The Methodist Church Ghana<br />New Aplaku Circuit<br /><span>Bethel Society MYF</span></p>
            <p>Young people growing in faith, serving others and enjoying life together.</p>
            <div className="row social">
              <a href={url("whatsapp") ?? "/member"} aria-label="WhatsApp group"><BrandIcon of="whatsapp" /></a>
              {url("facebook") && <a href={url("facebook")} aria-label="Facebook"><BrandIcon of="facebook" /></a>}
              {url("tiktok") && <a href={url("tiktok")} aria-label="TikTok"><BrandIcon of="tiktok" /></a>}
            </div>
          </div>
          <nav aria-labelledby="foot-explore">
            <h2 id="foot-explore">Explore</h2>
            <Link href="/">Home</Link>
            <Link href="/programmes">Programmes</Link>
            <Link href="/challenges">Challenges</Link>
            <Link href="/shop">Shop</Link>
            <Link href="/about">About MYF</Link>
            {home && <Link href={`/societies/${home.slug}`}>{home.name}</Link>}
          </nav>
          <nav aria-labelledby="foot-involved">
            <h2 id="foot-involved">Get involved</h2>
            {me ? <Link href="/member">My area</Link> : <><Link href="/join">Join Bethel MYF</Link><Link href="/sign-in">Sign in</Link></>}
            <Link href="/about#start">Start a fellowship</Link>
          </nav>
          <div className="stack start">
            <h2>Meet with us</h2>
            {home?.meets && <p>{home.meets}</p>}
            <p>Bring your Bible, good vibe and a friend.</p>
            {home && <Directions s={home} className="btn" />}
          </div>
        </div>
        <div className="wrap foot-end">
          <p>© {today().slice(0, 4)} Bethel Society MYF</p>
          <p className="foot-motto">We work. We witness. <span>We worship.</span></p>
          <Link href="/privacy">Privacy</Link>
          <Link href="/scripture">Bible versions</Link>
        </div>
      </footer>
      {me ? <Tabs places={[["/member", "My area", "person"], ["/programmes", "Programmes", "calendar"], ["/challenges", "Challenges", "trophy"], ["/shop", "Shop", "bag"]]}
        more={[["/", "Home page", "home"], ["/about", "About MYF", "info"], ...(me.approved ? [["/member/listings", "My listings", "till"] as Place] : []), ...(me.executive ? [["/office", "Executive area", "key"] as Place] : [])]} />
        : <Tabs out places={[["/", "Home", "home"], ["/programmes", "Programmes", "calendar"], ["/challenges", "Challenges", "trophy"], ["/shop", "Shop", "bag"]]}
          more={[["/join", "Join Bethel MYF", "people"], ["/sign-in", "Sign in", "person"], ["/about", "About MYF", "info"]]} />}
    </>
  );
}
