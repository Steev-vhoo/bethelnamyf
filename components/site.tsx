import Link from "next/link";
import type { ReactNode } from "react";
import { getMe } from "@/lib/session";
import type { SiteLink } from "@/lib/types";
import { rows } from "@/lib/db";
import { Logos } from "./ui";

export async function Site({ current, children }: { current?: string; children: ReactNode }) {
  const [me, links] = await Promise.all([getMe(), rows<SiteLink>`select name, url from site_links`]);
  const nav = [["/", "Home"], ["/programmes", "Programmes"], ["/about", "About"], ...(me?.executive ? [["/office", "Executive area"]] : [])];
  return (
    <>
      <a href="#main" className="skip">Skip to the page</a>
      <header className="top">
        <div className="wrap spread">
          <Link href="/" className="brand"><Logos /><span>Bethel NA MYF</span></Link>
          <nav aria-label="Main">
            {nav.map(([href, t]) => <Link key={href} href={href} className="navlink" aria-current={current === href ? "page" : undefined}>{t}</Link>)}
            {me ? <Link href="/member" className="btn btn-dark">My area</Link> : <Link href="/sign-in" className="btn btn-dark">Sign in</Link>}
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="wrap spread">
          <div className="stack">
            <Logos size={56} />
            <p className="society">The Methodist Church Ghana<br />New Aplaku Circuit<br /><span>Bethel Society MYF</span></p>
          </div>
          <div className="footlinks">
            <Link href="/">Home</Link>
            <Link href="/programmes">Programmes</Link>
            <Link href="/about">About MYF</Link>
            <Link href="/privacy">Privacy</Link>
            {links.filter((l) => l.name !== "whatsapp").map((l) => <a key={l.name} href={l.url}>{l.name === "facebook" ? "Facebook" : "TikTok"}</a>)}
          </div>
        </div>
      </footer>
    </>
  );
}
