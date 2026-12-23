import Link from "next/link";
import { Art, Edge, Ribbon, type Drawing } from "@/components/art";
import { Clip } from "@/components/clip";
import { Motion, PauseMotion } from "@/components/motion";
import { Site } from "@/components/site";

export const metadata = { title: "About MYF" };

// Drawn from the Methodist Youth Fellowship Youth Manual (handbook for youth members).
const AIMS = [
  "Give young people a fellowship of their own within the Methodist Church Ghana.",
  "Help them come to a personal faith in Jesus Christ, and to study, discuss and pray as that faith grows.",
  "Deepen their understanding of the Christian faith and how it applies to everyday life.",
  "Encourage them to serve in practical ways, for and on behalf of the church.",
  "Help them value the unity of the church in its diversity, and belong to a worldwide church.",
];
const BADGE = [
  ["Round shape", "The world, as a union of God and all Christian youth"],
  ["Blue", "The Methodist colour and the bright sky"],
  ["Yellow", "Golden Ghana, and the heavenly treasure we seek"],
  ["Shell", "God the Father protecting us, as a shell protects an oyster"],
  ["Triangle", "The Trinity: Father, Son and Holy Spirit"],
  ["Line under the shell", "A chain of brotherhood linking us to Christian young people everywhere"],
];
// Word for word as the manual prints it.
const ANTHEM = [
  ["We are the backbone of the Church of Christ;", "We are his soldiers in the fight for life:", "Come let us follow in where He doth lead:", "Fellow, follow, Jesus", "", "Lads and lasses of M.Y.F.", "Loud let victory songs resound", "We are the backbone of the Church of Christ:", "Fellow, follow, Jesus."],
  ["We’ll light the flaring torch to show the path:", "And help the cripple ones to find the way:", "Then all the inly blind will see the road", "See the road to Jesus", "", "Every foe will bow to our Lord", "While we Worship, Witness, Work:", "We are the backbone of the Church of Christ:", "Fellow, follow, Jesus."],
];
const GROUPS = [
  ["Wesley", "Rev. John Wesley", "1703–1791", "Father of Methodism. In 1738, at Aldersgate Street in London, he felt his heart “strangely warmed” and trusted in Christ alone. He was a gifted organiser who cared for the poor."],
  ["Kittoe", "Rev. Charles Dawson Kittoe", "Born 1913, Winneba", "He won the competition that gave MYF its badge and its motto, and helped the fellowship grow from Kumasi to Sekondi and Winneba."],
  ["Clegg", "Rev. Joseph Kwao Clegg", "Born 1910", "Known to young and old as “Uncle Joe”. The youth work he started at Agona Swedru caught the attention of the whole church, and he became a full-time youth worker."],
  ["Dagadu", "Rev. Peter Kwei Dagadu", "1907–1960", "He formed youth fellowships in every society of the Accra Circuit, and was the first full-time General Secretary of the Christian Council of Ghana."],
];
const DRAWN: Drawing[] = ["arcs", "shell", "triangle", "chain"];
const STEPS = [
  ["Speak to your minister", "Get their support first, and pray about it with others who are interested."],
  ["Choose good leaders", "Look for people who are dedicated, dependable, determined, diligent and a delight to be with."],
  ["Gather your members", "Announce it in church. The best way of all is members bringing friends."],
  ["Find a place and a time", "Almost any room or hall will do. Branches meet every week."],
  ["Plan your programmes", "Mix worship, Bible study and discussion with service and fun. Keep the rules simple."],
  ["Be recognised", "A new branch needs the approval of the Leaders’ Meeting. After about a year of good progress, the Diocesan Secretary asks Synod to recognise it officially."],
];

export default function About() {
  return (
    <Site current="/about">
      <Motion />
      <div className="home">
      <section className="section mist sides"><Art of="arcs" /><Art of="arcs" /><PauseMotion /><div className="wrap about">
        <div className="stack start">
          <p className="tag">About MYF</p>
          <h1 className="big">Young people, one in Christ</h1>
          <p className="lead">The Methodist Youth Fellowship began in Cape Coast in 1946, after the church’s Synod asked for a place where young men and women could talk openly about faith and life, and serve.</p>
          <p className="lead">Other branches soon followed. By August 2001 there were 515, with 21,355 members across Ghana.</p>
        </div>
        <div className="about-photo"><Clip name="singing" alt="Friends singing in church" /></div>
      </div></section>

      <Edge to="white" />
      <section className="section wrap stack">
        <h2 className="big">What we are here for</h2>
        <ol className="aims">{AIMS.map((a) => <li key={a}>{a}</li>)}</ol>
      </section>

      <Edge to="night" flip />
      <section className="section night"><div className="wrap emblem">
        <div className="halo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/myf.png" alt="The MYF badge" width={300} height={300} />
        </div>
        <div className="stack">
          <h2 className="big">What our badge means</h2>
          <dl>{BADGE.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}</dl>
          <p>Our motto is <b>We work, we witness, we worship</b>. We greet one another with <b>“We-One”</b>, because we are one in Christ.</p>
        </div>
      </div></section>

      <Edge to="blue" />
      <section className="section blue sung"><Art of="chain" /><div className="wrap stack">
        <h2 className="big">Our anthem</h2>
        <p>Words and music by the missionary Miss Morgan M. McDonald, based on our motto.</p>
        <ol className="anthem">{ANTHEM.map((v, i) => <li key={i}>{v.join("\n")}</li>)}</ol>
      </div></section>

      <Ribbon />
      <section className="section mist"><div className="wrap stack">
        <h2 className="big">Our four groups</h2>
        <p className="lead">Every branch has four groups, each named after a leader who shaped us.</p>
        <ul className="shows">
          {GROUPS.map(([g, name, dates, x], n) => <li key={g} className={`tone-${n}`}><div className="show-top"><Art of={DRAWN[n]} /></div><h3>{g}</h3><p><b>{name}</b><br /><span className="small">{dates}</span></p><p>{x}</p></li>)}
        </ul>
      </div></section>

      <Edge to="yellow" />
      <section className="section yellow involved"><Art of="shell" /><Art of="chain" /><div className="wrap stack">
        <h2 className="big">Being a member</h2>
        <div className="grid">
          <div className="card"><h3>Who can join</h3><p>Young people of the Methodist Church Ghana, aged 18 to 35. Friends from other churches are welcome as associate members, though they can’t hold office.</p></div>
          <div className="card"><h3>Your first months</h3><p>New members have up to three months to settle in and grow in faith. Then we welcome them at a service of dedication.</p></div>
          <div className="card"><h3>What we wear</h3>
            <p><b>Brothers:</b> white long-sleeved shirt, blue-black trousers and tie, black shoes and the badge.</p>
            <p><b>Sisters:</b> white kaba, long blue-black slit, headgear, white necklace and earrings, black shoes and the badge.</p>
            <p>That is for church parade. We wear white or the MYF T-shirt to meetings, and the Youth Cloth on big occasions.</p>
          </div>
        </div>
        <p><Link href="/join" className="btn btn-dark">Join Bethel MYF</Link></p>
      </div></section>

      <Edge to="white" flip />
      <section className="section wrap stack" id="start">
        <h2 className="big">Start a fellowship in your church</h2>
        <ol className="steps">{STEPS.map(([t, x]) => <li key={t}><h3>{t}</h3><p>{x}</p></li>)}</ol>
        <p className="muted small">From the Methodist Youth Fellowship Youth Manual.</p>
      </section>
      </div>
    </Site>
  );
}
