import Link from "next/link";
import { Art, Edge, Ribbon, type Drawing } from "@/components/art";
import { Countdown } from "@/components/countdown";
import { HeroVideo } from "@/components/hero-video";
import { Motion } from "@/components/motion";
import { Site } from "@/components/site";
import { Directions, Executives, Photo, PhotoStrip, Still, Theme, albumOf } from "@/components/society";
import { DateTile } from "@/components/ui";
import { rows } from "@/lib/db";
import { MONTHS, birthday, longDate, tileParts, today, when } from "@/lib/format";
import { getMe } from "@/lib/session";
import type { Programme, SiteLink, Society, Stats } from "@/lib/types";

const VALUES: [string, string, Drawing][] = [
  ["We work", "We serve our church and community, use our gifts and look after one another.", "chain"],
  ["We witness", "We share the love of Christ through evangelism, visits and the way we live.", "arcs"],
  ["We worship", "We pray, study the Bible and praise God together, week after week.", "shell"],
];
const DRAWN: Drawing[] = ["arcs", "shell", "triangle", "chain"];
const QUESTIONS = [
  ["Do I need an account to come?", "No. Just come along. An account lets members say they’re coming, see their parts and join the WhatsApp group."],
  ["Who can join MYF?", "Young people of the Methodist Church Ghana, aged 18 to 35. Friends from other churches can be associate members."],
  ["Who can have an account?", "Members aged 18 and over. An admin approves each one."],
  ["How do I join?", "Press Join, confirm your email with a code and tell us who you are. We’ll do the rest."],
  ["Who can see my details?", "Your phone number is seen only by you and our executives. Your birthday is shown only if you agree, and never with your age."],
  ["Can my society be on this site?", "Yes, we’d love that. Speak to any Bethel MYF executive."],
];

export default async function Home() {
  const [me, [{ stats }], birthdays, coming, links, societies] = await Promise.all([
    getMe(),
    rows<{ stats: Stats }>`select public_stats() as stats`,
    rows<{ first_name: string; birth_day: number; birth_month: number }>`select * from birthdays_this_month()`,
    rows<Programme>`select * from programmes where published and kind <> 'church' and held_on >= ${today()} order by held_on, starts_at limit 4`,
    rows<SiteLink>`select name, url from site_links where not members_only`,
    rows<Society>`select * from societies where listed order by created_at`,
  ]);
  const next = coming[0];
  const link = (n: string) => links.find((l) => l.name === n)?.url;
  // Bethel, as the first society. The site's programmes and numbers are its own.
  const first = societies[0];
  const pictures = first ? await albumOf(first.id, 9) : [];
  const [about, corner, corner2, ...strip] = pictures;
  return (
    <Site current="/">
      <Motion />
      <div className="home">
      <section className="hero">
        <HeroVideo />
        <div className="hero-in">
          <div className="hero-text">
            <h1>We work.<br />We witness.<br /><span>We worship.</span></h1>
            <p>Bring your Bible, good vibe and a friend.</p>
            <div className="row">
              <Link href="/programmes" className="btn">See programmes</Link>
              {!me && <Link href="/join" className="btn btn-white">Join Bethel MYF</Link>}
            </div>
          </div>
          {next && (
            <div className="next">
              <b>Next programme at Bethel</b>
              <h2>{next.title}</h2>
              <div className="row"><DateTile date={next.held_on} /><b>{when(next)}<br />{next.venue}</b></div>
              <Link href="/programmes" className="btn btn-white">I’m coming</Link>
            </div>
          )}
        </div>
      </section>

      <Edge to="mist" />
      <section className="mist welcome">
        <Art of="arcs" /><Art of="arcs" />
        <div className="corner">{corner ? <Photo id={corner.id} alt={corner.alt} /> : <Still name="clapping" alt="Friends clapping and singing in church" />}</div>
        <div className="wrap stack centre">
          <h2 className="huge"><span>Welcome to the</span> Methodist Youth Fellowship</h2>
          <p className="lead">We are young people growing in faith, serving others and enjoying life together. Whether church is new to you or has always been home, there is a place for you here.</p>
          <p><Link href="/about" className="btn">About MYF</Link></p>
        </div>
        <div className="corner corner-end">{corner2 ? <Photo id={corner2.id} alt={corner2.alt} /> : <Still name="bible" alt="Friends reading the Bible together" />}</div>
      </section>

      <Edge to="white" flip />
      {first && (
        <section className="section wrap about">
          <div className="about-photo">{about ? <Photo id={about.id} alt={about.alt} /> : <Still name="singing" alt="Friends singing in church" />}</div>
          <div className="stack start">
            <p className="tag">Who we are</p>
            <h2 className="big">{first.name}</h2>
            {first.about && <p className="lead">{first.about}</p>}
            {first.meets && <p><b>When we meet:</b> {first.meets}</p>}
            <div className="row"><Link href={`/societies/${first.slug}`} className="btn">About {first.name}</Link><Directions s={first} /></div>
          </div>
        </section>
      )}
      <section className="wrap values" aria-label="Our motto">
        {VALUES.map(([t, x, art]) => <div key={t}><Art of={art} /><h3>{t}</h3><p>{x}</p></div>)}
      </section>

      {first?.theme && <><Edge to="yellow" /><Theme s={first} /></>}

      <Edge to="night" flip />
      <section className="section night" id="societies">
        <div className="wrap stack">
          <h2 className="big centre">Our societies</h2>
          <div className="societies">
            {societies.map((s) => <Link key={s.id} href={`/societies/${s.slug}`} className="society-card"><b>{s.name}</b><span>{s.circuit}</span><i>Visit</i></Link>)}
            <div className="society-card society-next"><b>Is your society next?</b><span>Get your own page here. Speak to any Bethel MYF executive.</span><Link href="/about#start">How to start a fellowship</Link></div>
          </div>
        </div>
      </section>

      <Ribbon />

      <section className="section wrap stack">
        <h2 className="big centre">Coming up</h2>
        {coming.length ? (
          <ul className="shows">
            {coming.map((p, i) => {
              const t = tileParts(p.held_on);
              return (
                <li key={p.id}>
                  <div className="show-top">
                    {p.picture_id ? <Photo id={p.picture_id} alt="" /> : <Art of={DRAWN[i]} />}
                    <p className="show-date"><span>{t.day}</span><b>{t.n}</b><span>{t.month}</span></p>
                  </div>
                  <h3>{p.title}</h3>
                  {p.summary && <p className="grow">{p.summary}</p>}
                  <p className="small"><b>{[when(p), p.venue].filter(Boolean).join(", ")}</b></p>
                  <Link href="/programmes" className="btn btn-small" aria-label={`I’m coming: ${p.title}, ${longDate(p.held_on)}`}>I’m coming</Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="centre">New dates will be here soon.</p>}
        <p className="centre"><Link href="/programmes" className="btn">All programmes</Link></p>
      </section>

      {next && <>
        <Edge to="night" />
        <section className="countdown">
          <Still name="bible-study" alt="" />
          <Art of="arcs" />
          <div className="wrap stack centre">
            <h2>Until {next.title}</h2>
            <Countdown to={`${next.held_on}T${next.starts_at ?? "00:00:00"}Z`} />
          </div>
        </section>
        <Edge to="white" flip />
      </>}

      <section className="section wrap stack">
        <h2 className="big">Bethel in numbers</h2>
        <div className="grid grid-small">
          <p className="stat"><b>{stats.members}</b><span>{stats.members === 1 ? "member" : "members"}</span></p>
          <p className="stat"><b>{stats.joined_this_year}</b><span>joined this year</span></p>
          <p className="stat"><b>{stats.programmes_this_year}</b><span>{stats.programmes_this_year === 1 ? "programme" : "programmes"} this year</span></p>
          <p className="stat"><b>{stats.last_attendance}</b><span>members at our last programme</span></p>
        </div>
      </section>

      {first && <Executives s={first} />}

      {birthdays.length > 0 && <>
        <Edge to="blue" />
        <section className="section blue">
          <div className="wrap stack">
            <h2>{MONTHS[Number(today().slice(5, 7)) - 1]} birthdays</h2>
            <div className="grid grid-small centre">
              {birthdays.map((b, i) => (
                <div key={i} className="stack tight party"><span className="initial" aria-hidden="true">{b.first_name[0]}</span><h3>{b.first_name}</h3><p>{birthday(b.birth_day, b.birth_month)}</p></div>
              ))}
            </div>
          </div>
        </section>
      </>}

      <Edge to="yellow" flip />
      <section className="section yellow involved">
        <Art of="shell" /><Art of="chain" />
        <div className="wrap stack">
          <h2 className="big centre">Get involved</h2>
          <div className="grid">
            <div className="card white"><h3>Come on Sunday</h3><p className="grow">{first?.meets ? `${first.meets}. ` : ""}Bring a Bible, and bring a friend.</p><p><Link href="/programmes" className="btn btn-dark">See programmes</Link></p></div>
            <div className="card white"><h3>Become a member</h3><p className="grow">Say you’re coming, take a part in programmes and keep up with your dues.</p><p><Link href={me ? "/member" : "/join"} className="btn btn-dark">{me ? "My area" : "Join Bethel MYF"}</Link></p></div>
            <div className="card white"><h3>Stay close</h3><p className="grow">Follow us, or sign in to join the WhatsApp group.</p>
              <div className="row">
                {link("facebook") && <a className="btn btn-dark btn-small" href={link("facebook")}>Facebook</a>}
                {link("tiktok") && <a className="btn btn-dark btn-small" href={link("tiktok")}>TikTok</a>}
                <Link className="btn btn-dark btn-small" href="/member">WhatsApp</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Edge to="white" />
      <section className="section wrap faq">
        <div className="stack start"><p className="tag">Good to know</p><h2 className="big">Questions people ask</h2></div>
        <div>{QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </section>

      <PhotoStrip pictures={strip} />
      </div>
    </Site>
  );
}
