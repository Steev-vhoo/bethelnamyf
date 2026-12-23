import { notFound } from "next/navigation";
import { addQuestion, addReadings, publishChallenge, removeStep, saveChallenge, saveStep } from "@/app/actions";
import { Office } from "@/components/office";
import { Readings } from "@/components/readings";
import { Back, Empty, Field, Hidden, type Search } from "@/components/ui";
import { Way } from "@/components/way";
import { rows } from "@/lib/db";
import { isId } from "@/lib/format";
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
  await requireExecutive();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [[c], steps, counts] = await Promise.all([
    rows<Challenge>`select * from challenges where id = ${id}`,
    rows<Step & { correct: number | null }>`select s.*, a.correct from challenge_steps s left join challenge_answers a on a.step_id = s.id where s.challenge_id = ${id} order by s.position`,
    rows<{ step_id: string; done: number; teams: number; correct: number }>`select * from challenge_counts()`,
  ]);
  if (!c) notFound();
  const count = new Map(counts.map((x) => [x.step_id, x]));
  const quiz = c.kind === "quiz";
  return (
    <Office title={c.title} intro={c.published ? "Published. Everyone can see it." : "A draft. Only executives can see it."} current="/office/challenges" search={searchParams}
      action={<form action={publishChallenge}><Hidden challenge={id} published={c.published ? "no" : "yes"} /><button className={`btn ${c.published ? "btn-line" : ""}`}>{c.published ? "Hide" : "Publish"}</button></form>}>
      <div className="row"><Back href="/office/challenges">All challenges</Back><Way mode={c.mode} /></div>
      <div className="grid">
        <div className="card">
          <h2>{quiz ? "Questions" : "Readings"}</h2>
          {steps.length ? <ol className="list">{steps.map((s) => {
            const n = count.get(s.id);
            return (
              <li key={s.id}>
                <div className="grow"><b>{quiz ? "" : `Day ${s.position}: `}{s.title}</b>
                  <p className="muted small">{quiz && s.correct ? `Answer: ${s.choices[s.correct - 1]}. ` : ""}{n ? `${[n.done && `${n.done} ${n.done === 1 ? "member" : "members"}`, n.teams && `${n.teams} ${n.teams === 1 ? "team" : "teams"}`].filter(Boolean).join(" and ")} ${quiz ? `answered, ${n.correct} right` : "read it"}.` : quiz ? "No answers yet." : ""}</p></div>
                <details key={JSON.stringify(s)}><summary aria-label={`Change ${s.title}`}>Change</summary>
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
            <h2>Details</h2>
            <Field label="Title"><input name="title" required maxLength={80} defaultValue={c.title} /></Field>
            <Field label="Who takes part" hint="A team shares one set of answers, worth 20 points each"><select name="mode" defaultValue={c.mode}><option value="either">Individual or team, members choose</option><option value="solo">Individual only</option><option value="team">Team only</option></select></Field>
            <Field label="Short description"><input name="summary" maxLength={300} defaultValue={c.summary ?? ""} /></Field>
            <div className="pair"><Field label="Starts"><input name="starts_on" type="date" required defaultValue={c.starts_on} /></Field><Field label="Ends" hint="Leave empty to keep it open"><input name="ends_on" type="date" defaultValue={c.ends_on ?? ""} /></Field></div>
            <button className="btn">Save</button>
          </form>
        </div>
      </div>
    </Office>
  );
}
