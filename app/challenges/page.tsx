import Link from "next/link";
import { doStep, enterChallenge } from "@/app/actions";
import { Art, Edge } from "@/components/art";
import { Motion, PauseMotion } from "@/components/motion";
import { ReadingDays, type Lesson } from "@/components/reading-days";
import { Site } from "@/components/site";
import { Way } from "@/components/way";
import { Hidden, Notice, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { MONTHS, longDate, today } from "@/lib/format";
import { getMe } from "@/lib/session";
import type { Challenge, Step } from "@/lib/types";

export const metadata = { title: "Challenges" };
type Mark = { step_id: string; choice: number | null; correct: number | null };

/** Which day of the reading it is. Day 1 is the start date. */
const dayOf = (c: Challenge) => Math.round((Date.parse(today()) - Date.parse(c.starts_on)) / 86_400_000) + 1;

type Play = { c: Challenge; steps: Step[]; marks: Map<string, Mark>; member: boolean; together: boolean };

function Reading({ c, steps, marks, member, together, learned }: Play & { learned: Record<string, Lesson> }) {
  const day = dayOf(c);
  const done = steps.filter((s) => marks.has(s.id)), wrote = steps.filter((s) => learned[s.id]), back = wrote.filter((s) => learned[s.id].status === "again");
  const now = steps.find((s) => s.position === day);
  const missed = steps.some((s) => s.position < day && !learned[s.id]);
  return (
    <>
      {now ? <p className="today">Today: <b>{now.title}</b></p> : <p className="today">{done.length === steps.length ? `${together ? "Your team" : "You"} finished it!` : "Every day is open now."}</p>}
      {member ? (
        <>
          <p>{together ? `Your team has read ${done.length} of ${steps.length}, and you’ve written about ${wrote.length}.` : `You’ve read ${done.length} of ${steps.length}.`} {wrote.filter((s) => learned[s.id].status === "approved").length} approved. {missed ? "Missed a day? Press it to catch up." : "Press a day to see what you wrote."}</p>
          {back.length > 0 && <p><b>An executive sent back {back.map((s) => s.title).join(", ")}.</b> Press the day marked ! to see why.</p>}
          <ReadingDays key={wrote.map((s) => learned[s.id].status + learned[s.id].body.length).join()} challenge={c.id} steps={steps} day={day} done={done.map((s) => s.id)} learned={learned} together={together} />
        </>
      ) : (
        <>
          <p>Read each day and write what you learned.</p>
          <ol className="days">{steps.map((s) => <li key={s.id}><span className="day day-shut" title={s.title} role="img" aria-label={`Day ${s.position}, ${s.title}`}>{s.position}</span></li>)}</ol>
        </>
      )}
    </>
  );
}

function Quiz({ c, steps, marks, member, together }: Play) {
  const next = steps.find((s) => !marks.has(s.id));
  const answered = steps.filter((s) => marks.has(s.id));
  const right = answered.filter((s) => marks.get(s.id)!.choice === marks.get(s.id)!.correct).length;
  if (!member) return <p>{steps.length} {steps.length === 1 ? "question" : "questions"}, with one try at each.</p>;
  return (
    <>
      {next ? (
        <form action={doStep} className="stack">
          <Hidden challenge={c.id} step={next.id} />
          <p>Question {steps.indexOf(next) + 1} of {steps.length}</p>
          {together && <p>Your team gets one answer, so talk about it first.</p>}
          <p className="question">{next.title}</p>
          <div className="stack tight">{next.choices.map((x, i) => <button key={x} name="choice" value={i + 1} className="choice">{x}</button>)}</div>
        </form>
      ) : <p className="today">{together ? "Your team" : "You"} got <b>{right} of {steps.length}</b> right</p>}
      {answered.length > 0 && (
        <ul className="list marks">{answered.toReversed().map((s) => {
          const m = marks.get(s.id)!, good = m.choice === m.correct;
          return <li key={s.id}><div><p>{s.title}</p><p><b>{good ? "✓ Right: " : "✗ Not quite. It’s "}{s.choices[(m.correct ?? 1) - 1]}</b></p></div></li>;
        })}</ul>
      )}
    </>
  );
}

export default async function Challenges({ searchParams }: { searchParams: Search }) {
  const me = await getMe();
  const month = today().slice(0, 7), start = `${month}-01`;
  const member = Boolean(me?.approved);
  const [list, steps, table, mine, [points], entries, wrote] = await Promise.all([
    rows<Challenge>`select * from challenges where published and (ends_on is null or ends_on >= ${today()}) order by starts_on desc, created_at`,
    rows<Step>`select s.* from challenge_steps s join challenges c on c.id = s.challenge_id where c.published order by s.position`,
    rows<{ team: string; points: number }>`select * from team_table(${start})`,
    member ? rows<Mark>`select * from my_marks()` : [],
    member ? rows<{ p: number }>`select my_points(${start}) as p` : [],
    member ? rows<{ challenge_id: string; as_team: boolean }>`select challenge_id, as_team from challenge_entries` : [],
    member ? rows<Lesson>`select step_id, body, status, note from challenge_learnings where member_id = ${me!.member!.id}` : [],
  ]);
  const team = me?.member?.team?.trim();
  const learned = Object.fromEntries(wrote.map((w) => [w.step_id, w]));
  const marks = new Map(mine.map((m) => [m.step_id, m]));
  const on = list.filter((c) => c.starts_on <= today());
  const coming = list.filter((c) => c.starts_on > today()).reverse().slice(0, 3);
  const top = Math.max(1, ...table.map((t) => t.points));
  const monthName = MONTHS[Number(month.slice(5)) - 1];
  return (
    <Site current="/challenges">
      <Motion />
      <div className="home">
        <section className="night masthead">
          <Art of="triangle" /><PauseMotion />
          <div className="wrap stack"><h1>Take the<br /><span>challenge</span></h1><p className="lead">Read together, test yourself, on your own or as a team.</p></div>
        </section>
        <Edge to="white" />
        <section className="section wrap stack">
          <Notice search={searchParams} />
          {!on.length && <div className="panel centre"><h2>{coming.length ? "Get ready" : "Coming soon"}</h2><p>{coming.length ? "The next challenge is on its way." : "The first challenge will be here soon."}</p></div>}
          <div className="tasks">
            {on.map((c) => {
              const chose = entries.find((e) => e.challenge_id === c.id)?.as_team;
              const together = c.mode === "team" || (c.mode === "either" && chose === true);
              // Members first say whether they play alone or with their team. Without a team, a team challenge can only be looked at.
              const choosing = member && c.mode === "either" && chose === undefined;
              const stuck = member && together && !team;
              const play = { c, steps: steps.filter((s) => s.challenge_id === c.id), marks, member: member && !choosing && !stuck, together };
              return (
                <article key={c.id} id={`c-${c.id}`} className={`panel ${c.kind === "quiz" ? "gold" : "indigo"}`}>
                  <p className="row kind"><Way mode={c.mode} /><span>{c.kind === "quiz" ? "Quiz" : "Reading challenge"}</span></p>
                  <h2>{c.title}</h2>
                  {c.summary && <p>{c.summary}</p>}
                  {member && !choosing && c.mode === "either" && <p><b>You’re playing {together ? "with your team" : "on your own"}{together && team && `, ${team}`}.</b></p>}
                  {c.kind === "quiz" ? <Quiz {...play} /> : <Reading {...play} learned={learned} />}
                  {choosing && (
                    <form action={enterChallenge} className="stack tight"><Hidden challenge={c.id} />
                      <p><b>How will you take part?</b> You can’t switch later.</p>
                      <div className="row">
                        <button name="way" value="solo" className="btn btn-white">On my own</button>
                        {team && <button name="way" value="team" className="btn">With my team, {team}</button>}
                      </div>
                      {!team && <p className="small">To play as a team, ask an executive to put you in one first.</p>}
                    </form>
                  )}
                  {stuck && <p><b>This one is for teams.</b> Ask an executive to put you in one.</p>}
                  {c.ends_on && <p className="small">Open until {longDate(c.ends_on)}</p>}
                  {!member && <p><Link href={me ? "/member" : "/sign-in"} className="btn">{me ? "Waiting for approval" : "Sign in to take part"}</Link></p>}
                </article>
              );
            })}
          </div>
          {coming.length > 0 && <><h2>Coming next</h2><ul className="list">{coming.map((c) => <li key={c.id}><div className="stack tight start"><Way mode={c.mode} /><h3>{c.title}</h3>{c.summary && <p>{c.summary}</p>}</div><b>Starts {longDate(c.starts_on)}</b></li>)}</ul></>}
        </section>
        <Edge to="mist" flip />
        <section className="section mist">
          <div className="wrap board">
            <div className="stack start">
              <p className="tag">{monthName} points</p>
              <h2 className="big">Which team is ahead?</h2>
              {me?.member && member && <p className="lead">You’ve earned <b>{points.p}</b> {points.p === 1 ? "point" : "points"} this month{me.member.team ? ` for ${me.member.team}` : ". You’re not in a team yet, so ask an executive to add you"}.</p>}
              <p>5 points for a right answer, or a day’s reading once an executive approves what you learned. 10 for coming to a programme, and 10 for doing a part in one. When a team takes a challenge together, each reading or right answer earns the team 20. Points never come from giving, and the table starts fresh each month.</p>
              {!me && <p><Link href="/join" className="btn">Join Bethel MYF</Link></p>}
            </div>
            {table.length ? <ol className="race">{table.map((t) => <li key={t.team}><span className="spread"><b>{t.team}</b><b>{t.points}</b></span><i style={{ width: `${Math.max(3, (t.points / top) * 100)}%` }} /></li>)}</ol> : <p>Teams will appear here once members are put into them.</p>}
          </div>
        </section>
      </div>
    </Site>
  );
}
