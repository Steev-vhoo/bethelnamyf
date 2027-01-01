import Link from "next/link";
import { Icon } from "@/components/icon";
import { addChallenge } from "@/app/actions";
import { Office } from "@/components/office";
import { Empty, Field, type Search } from "@/components/ui";
import { Way } from "@/components/way";
import { Sheet } from "@/components/sheet";
import { rows } from "@/lib/db";
import { longDate, today } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import type { Challenge } from "@/lib/types";

export const metadata = { title: "Challenges" };

export default async function OfficeChallenges({ searchParams }: { searchParams: Search }) {
  await requireExecutive();
  const list = await rows<Challenge & { steps: number; waiting: number }>`select c.*, (select count(*) from challenge_steps s where s.challenge_id = c.id) as steps,
    (select count(*) from challenge_learnings l join challenge_steps s on s.id = l.step_id where s.challenge_id = c.id and l.status = 'waiting') as waiting from challenges c order by starts_on, created_at`;
  const done = (c: Challenge) => c.ends_on !== null && c.ends_on < today();
  const now = list.filter((c) => !done(c)), past = list.filter(done);
  const line = (c: (typeof list)[number]) => (
          <li key={c.id}>
            <div className="grow"><h3><Link href={`/office/challenges/${c.id}`} className="cover">{c.title}</Link></h3><p className="muted small">{c.kind === "quiz" ? `Quiz, ${c.steps} ${c.steps === 1 ? "question" : "questions"}` : `Reading, ${c.steps} ${c.steps === 1 ? "day" : "days"}`}. Starts {longDate(c.starts_on)}{c.ends_on && `, ends ${longDate(c.ends_on)}`}</p></div>
            {c.waiting > 0 && <Link href={`/office/challenges/${c.id}#learned`} className="badge badge-wait">{c.waiting} to review</Link>}
            <Way mode={c.mode} />
            <span className={`badge ${c.published ? "" : "badge-wait"}`}>{c.published ? "Published" : "Draft"}</span>
            <Icon of="next" />
          </li>
  );
  return (
    <Office title="Challenges" intro="Readings and quizzes for members. Points go to their teams." current="/office/challenges" search={searchParams} action={<div className="row"><Sheet name="challenge" label="Add a challenge"><h2>Add a challenge</h2><form action={addChallenge} className="form">
          <Field label="Type"><select name="kind"><option value="reading">Reading, one for each day</option><option value="quiz">Quiz</option></select></Field>
          <Field label="Who takes part" hint="A team shares one set of answers, worth 20 points each"><select name="mode" defaultValue={"either"}><option value="either">Individual or team, members choose</option><option value="solo">Individual only</option><option value="team">Team only</option></select></Field>
          <Field label="Title"><input name="title" required maxLength={80} /></Field>
          <Field label="Short description"><input name="summary" maxLength={300} /></Field>
          <div className="pair"><Field label="Starts"><input name="starts_on" type="date" required defaultValue={today()} /></Field><Field label="Ends" hint="Leave empty to keep it open"><input name="ends_on" type="date" /></Field></div>
          <button className="btn">Add as a draft</button>
        </form></Sheet><Link href="/office/challenges/import" className="btn btn-line"><Icon of="upload" />Add a bank</Link></div>}>
      <div className="card">
        {now.length ? <ul className="list">{now.map(line)}</ul> : <Empty>No challenges now or coming.</Empty>}
        {past.length > 0 && <details><summary><Icon of="down" />Finished ({past.length})</summary><ul className="list">{past.toReversed().map(line)}</ul></details>}
      </div>
    </Office>
  );
}
