import Link from "next/link";
import { HeroVideo } from "@/components/hero-video";
import { Site } from "@/components/site";
import { DateTile } from "@/components/ui";
import type { Programme, SiteLink, Stats } from "@/lib/types";
import { MONTHS, birthday, today, when } from "@/lib/format";
import { getMe } from "@/lib/session";
import { rows } from "@/lib/db";

const TONES = ["indigo", "blue", "night"];

export default async function Home() {
  const [me, [{ stats }], birthdays, coming, links] = await Promise.all([
    getMe(),
    rows<{ stats: Stats }>`select public_stats() as stats`,
    rows<{ first_name: string; birth_day: number; birth_month: number }>`select * from birthdays_this_month()`,
    rows<Programme>`select * from programmes where published and kind <> 'church' and held_on >= ${today()} order by held_on limit 3`,
    rows<SiteLink>`select name, url from site_links`,
  ]);
  const next = coming[0];
  const link = (n: string) => links.find((l) => l.name === n)?.url;
  return (
    <Site current="/">
      <section className="hero">
        <HeroVideo />
        <div className="hero-in">
          <div className="hero-text">
            <h1>We work.<br />We witness.<br /><span>We worship.</span></h1>
            <p>Methodist Youth Fellowship, Bethel Society. Bring your Bible and a friend.</p>
            <div className="row">
              <Link href="/programmes" className="btn">See programmes</Link>
              {!me && <Link href="/join" className="btn btn-white">Join Bethel MYF</Link>}
            </div>
          </div>
          {next && (
            <div className="next">
              <b>Next programme</b>
              <h2>{next.title}</h2>
              <div className="row"><DateTile date={next.held_on} /><b>{when(next)}<br />{next.venue}</b></div>
              <Link href="/programmes" className="btn btn-white">I’m coming</Link>
            </div>
          )}
        </div>
      </section>

      <section className="section wrap stack">
        <h2>Our fellowship</h2>
        <div className="grid grid-small">
          <p className="stat"><b>{stats.members}</b><span>{stats.members === 1 ? "member" : "members"}</span></p>
          <p className="stat"><b>{stats.joined_this_year}</b><span>joined this year</span></p>
          <p className="stat"><b>{stats.programmes_this_year}</b><span>{stats.programmes_this_year === 1 ? "programme" : "programmes"} this year</span></p>
          <p className="stat"><b>{stats.last_attendance}</b><span>members at our last programme</span></p>
        </div>
      </section>

      <section className="section mist">
        <div className="wrap stack">
          <div className="spread"><h2>Coming up</h2><Link href="/programmes" className="textlink">All programmes</Link></div>
          {coming.length ? (
            <div className="grid">
              {coming.map((p, i) => (
                <article key={p.id} className={`card ${TONES[i]}`}>
                  <h3>{p.title}</h3>
                  <p className="grow">{p.summary}</p>
                  <div className="row"><DateTile date={p.held_on} plain={i === 2} /><b>{when(p)}<br />{p.venue}</b></div>
                </article>
              ))}
            </div>
          ) : <p>New dates will be here soon.</p>}
        </div>
      </section>

      {birthdays.length > 0 && (
        <section className="section blue">
          <div className="wrap stack">
            <h2>{MONTHS[Number(today().slice(5, 7)) - 1]} birthdays</h2>
            <div className="grid grid-small centre">
              {birthdays.map((b, i) => (
                <div key={i} className="stack tight"><span className="initial" aria-hidden="true">{b.first_name[0]}</span><h3>{b.first_name}</h3><p>{birthday(b.birth_day, b.birth_month)}</p></div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" style={{ background: "var(--yellow)" }}>
        <div className="wrap spread">
          <div className="stack tight"><h2>Stay close</h2><p>Follow us, or sign in to join the WhatsApp group.</p></div>
          <div className="row">
            {link("facebook") && <a className="btn btn-dark" href={link("facebook")}>Facebook</a>}
            {link("tiktok") && <a className="btn btn-dark" href={link("tiktok")}>TikTok</a>}
            <Link className="btn btn-dark" href="/member">Join on WhatsApp</Link>
          </div>
        </div>
      </section>
    </Site>
  );
}
