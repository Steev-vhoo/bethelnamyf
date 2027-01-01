import Link from "next/link";
import { Icon } from "@/components/icon";
import { notFound } from "next/navigation";
import { addQuestion, addReadings, publishChallenge, removeChallenge, removeStep, reviewLearning, saveChallenge, saveStep } from "@/app/actions";
import { Office } from "@/components/office";
import { Readings } from "@/components/readings";
import { Back, Empty, Field, Hidden, type Search } from "@/components/ui";
import { Way } from "@/components/way";
import { isId, longDate, today } from "@/lib/format";
import { rows } from "@/lib/db";
import { requireExecutive } from "@/lib/session";
import type { Challenge, Step } from "@/lib/types";

export const metadata = { title: "Challenge" };

const Choices = ({ of, correct }: { of: string[]; correct?: number }) => (
  <>
    {of.map((x, i) => <Field key={i} label={`Answer ${i + 1}`}><input name="option" defaultValue={x} required={Boolean(correct) || i < 2} maxLength={120} /></Field>)}
    <Field label="Which one is right?"><select name="correct" required defaultValue={correct ?? ""}><option value="">Choose</option>{of.map((_, i) => <option key={i} value={i + 1}>Answer {i + 1}</option>)}</select></Field>
  </>
);

export default async function OneChallenge({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const me = await requireExecutive();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [[c], steps, counts, learnings, players] = await Promise.all([
    rows<Challenge>`select * from challenges where id = ${id}`,
    rows<Step & { correct: number | null }>`select s.*, a.correct from challenge_steps s left join challenge_answers a on a.step_id = s.id where s.challenge_id = ${id} order by s.position`,
    rows<{ step_id: string; done: number; teams: number; correct: number }>`select * from challenge_counts()`,
    rows<{ step_id: string; member_id: string; name: string; body: string; written_at: string; status: "waiting" | "approved" | "again"; note: string | null; reviewed_at: string | null; reviewer: string | null; seen: string }>`
      select l.step_id, l.member_id, m.first_name || ' ' || m.last_name as name, l.body, l.written_at, l.status, l.note, l.reviewed_at, md5(l.body) as seen,
        (select r.first_name || ' ' || r.last_name from members r where r.user_id = l.reviewed_by) as reviewer
      from challenge_learnings l join challenge_steps s on s.id = l.step_id join members m on m.id = l.member_id
      where s.challenge_id = ${id} order by l.written_at`,
    rows<{ id: string; name: string; team: string | null }>`select id, first_name || ' ' || last_name as name, team from members where status = 'active' order by first_name, last_name`,
  ]);
  if (!c) notFound();
  const count = new Map(counts.map((x) => [x.step_id, x]));
  const quiz = c.kind === "quiz";
  // Days open so far, and how many each member has written about, fewest first.
  const open = steps.filter((s) => Date.parse(c.starts_on) + (s.position - 1) * 86_400_000 <= Date.parse(today()));
  const waiting = learnings.filter((l) => l.status === "waiting"), titles = new Map(steps.map((s) => [s.id, s.title]));
  const taking = players.map((p) => ({ ...p, n: learnings.filter((l) => l.member_id === p.id).length }));
  const started = taking.filter((p) => p.n).sort((a, b) => a.n - b.n), notYet = taking.filter((p) => !p.n);
  return (
    <Office title={c.title} intro={c.published ? "Published. Everyone can see it." : "A draft. Only executives can see it."} current="/office/challenges" search={searchParams}
      action={<form action={publishChallenge}><Hidden challenge={id} published={c.published ? "no" : "yes"} /><button className={`btn ${c.published ? "btn-line" : ""}`}>{c.published ? "Hide" : "Publish"}</button></form>}>
      <div className="row"><Back href="/office/challenges">All challenges</Back><Way mode={c.mode} />{quiz && steps.length > 0 && <Link href={`/office/challenges/${id}/try`} className="btn btn-small btn-line">Try it</Link>}</div>
      {!quiz && c.published && open.length > 0 && (
        <div className="grid">
          <div className="card" id="learned">
            <h2>Lessons to review</h2>
            {waiting.length ? <ul className="list">{waiting.map((l) => (
              <li key={l.step_id + l.member_id}><div className="stack tight grow">
                <p><b>{l.name}</b>, {titles.get(l.step_id)} <span className="muted small">{longDate(l.written_at)}</span></p>
                <p className="wrote">{l.body}</p>
                {l.member_id === me.member?.id ? <p className="muted small">This is yours, so another executive has to review it.</p> : (
                  <div className="row start-row">
                    <form action={reviewLearning}><Hidden challenge={id} step={l.step_id} member={l.member_id} seen={l.seen} approve="yes" /><button className="btn btn-small" aria-label={`Approve: ${l.name}, ${titles.get(l.step_id)}`}>Approve</button></form>
                    <details><summary aria-label={`Send back: ${l.name}, ${titles.get(l.step_id)}`}><Icon of="back" />Send back</summary>
                      <form action={reviewLearning} className="form"><Hidden challenge={id} step={l.step_id} member={l.member_id} seen={l.seen} approve="no" />
                        <Field label="What should they add?"><textarea name="note" rows={2} required maxLength={300} /></Field><button className="btn btn-small">Send back</button></form>
                    </details>
                  </div>
                )}
              </div></li>
            ))}</ul> : <Empty>Nothing is waiting.</Empty>}
            {learnings.length > waiting.length && <h3>Reviewed</h3>}
            {open.toReversed().map((s) => {
              const day = learnings.filter((l) => l.step_id === s.id && l.status !== "waiting");
              return day.length > 0 && (
                <details key={s.id}><summary><Icon of="down" />{s.title} ({day.length})</summary>
                  <ul className="list">{day.map((l) => <li key={l.member_id}><div className="grow"><b>{l.name}</b> <span className={`badge ${l.status === "again" ? "badge-wait" : ""}`}>{l.status === "again" ? "Sent back" : "Approved"}</span><p className="wrote">{l.body}</p><p className="muted small">{l.note && `“${l.note}” `}{l.reviewer && `Reviewed by ${l.reviewer}, `}{l.reviewed_at && longDate(l.reviewed_at)}</p></div></li>)}</ul>
                </details>
              );
            })}
          </div>
          <div className="card">
            <h2>Who is taking part</h2>
            <p>{open.length} {open.length === 1 ? "day is" : "days are"} open so far. This counts the days each person has written about.</p>
            {started.length > 0 && <ul className="list">{started.map((p) => <li key={p.id}><span><b>{p.name}</b>{p.team && `, ${p.team}`}</span><span className="badge">{p.n} of {open.length}</span></li>)}</ul>}
            {notYet.length > 0 && <details><summary><Icon of="down" />Nothing written yet ({notYet.length})</summary><ul className="list">{notYet.map((p) => <li key={p.id}><span>{p.name}{p.team && `, ${p.team}`}</span></li>)}</ul></details>}
          </div>
        </div>
      )}
      <div className="grid">
        <div className="card">
          <h2>{quiz ? "Questions" : "Readings"}</h2>
          {steps.length ? <ol className="list">{steps.map((s) => {
            const n = count.get(s.id);
            return (
              <li key={s.id}>
                <div className="grow"><b>{quiz ? "" : `Day ${s.position}: `}{s.title}</b>
                  <p className="muted small">{quiz && s.correct ? `Answer: ${s.choices[s.correct - 1]}. ` : ""}{n ? `${[n.done && `${n.done} ${n.done === 1 ? "member" : "members"}`, n.teams && `${n.teams} ${n.teams === 1 ? "team" : "teams"}`].filter(Boolean).join(" and ")} ${quiz ? `answered, ${n.correct} right` : "read it"}.` : quiz ? "No answers yet." : ""}</p></div>
                <details key={JSON.stringify(s)}><summary aria-label={`Change ${s.title}`}><Icon of="pencil" />Change</summary>
                  <form action={saveStep} className="form"><Hidden challenge={id} id={s.id} />
                    <Field label={quiz ? "Question" : "Reading"}><input name="title" required maxLength={200} defaultValue={s.title} /></Field>
                    {quiz && <Choices of={s.choices} correct={s.correct ?? undefined} />}
                    <button className="btn btn-small">Save</button>
                  </form>
                  {/* Removing a day from the middle would leave a gap, so readings go from the end. */}
                  {(quiz || s === steps.at(-1)) && !n && <form action={removeStep}><Hidden challenge={id} id={s.id} /><button className="btn btn-small btn-line" aria-label={`Remove ${s.title}`}>Remove</button></form>}
                </details>
              </li>
            );
          })}</ol> : <Empty>{quiz ? "No questions yet." : "No readings yet."}</Empty>}
        </div>
        <div className="stack">
          {quiz ? (
            <form action={addQuestion} className="card" key={steps.length}><Hidden challenge={id} /><h2>Add a question</h2>
              <Field label="Question"><input name="title" required maxLength={200} /></Field><Choices of={["", "", "", ""]} /><button className="btn">Add question</button></form>
          ) : <form action={addReadings} className="card" key={steps.length}><Hidden challenge={id} /><h2>Add readings</h2><Readings /><button className="btn">Add readings</button></form>}
          <form action={saveChallenge} className="card" key={JSON.stringify(c)}><Hidden challenge={id} />
            <h2><Icon of="person" />Details</h2>
            <Field label="Title"><input name="title" required maxLength={80} defaultValue={c.title} /></Field>
            <Field label="Who takes part" hint="A team shares one set of answers, worth 20 points each"><select name="mode" defaultValue={c.mode}><option value="either">Individual or team, members choose</option><option value="solo">Individual only</option><option value="team">Team only</option></select></Field>
            <Field label="Short description"><input name="summary" maxLength={300} defaultValue={c.summary ?? ""} /></Field>
            <div className="pair"><Field label="Starts"><input name="starts_on" type="date" required defaultValue={c.starts_on} /></Field><Field label="Ends" hint="Leave empty to keep it open"><input name="ends_on" type="date" defaultValue={c.ends_on ?? ""} /></Field></div>
            <button className="btn">Save</button>
          </form>
          {!c.published && !counts.some((x) => titles.has(x.step_id)) && (
            <details className="card"><summary><Icon of="bin" />Delete this draft</summary>
              <form action={removeChallenge} className="form"><Hidden challenge={id} /><p>This also deletes its {quiz ? "questions" : "readings"}. It can’t be undone.</p><button className="btn btn-small btn-line">Delete {c.title}</button></form></details>
          )}
        </div>
      </div>
    </Office>
  );
}
