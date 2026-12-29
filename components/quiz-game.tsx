"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { answerQuiz } from "@/app/actions";
import { badgesFor, finished, mixed, rightIn, stars, streak, type Run } from "@/lib/quiz";
import type { Answered, Step } from "@/lib/types";
import { Badge, Stars } from "./stars";

const SHAPES = ["M50 12L92 86H8z", "M50 8a42 42 0 1 0 .1 0z", "M14 14h72v72H14z", "M50 4l46 46-46 46L4 50z", "M34 8h32v26h26v32H66v26H34V66H8V34h26z"];
const YES = ["Yes!", "Correct!", "Well done!", "That’s right!", "Brilliant!"];
const NO = ["Not this time.", "Good try.", "So close."];

type Props = {
  id: string; title: string; steps: Step[]; back: string; site: string;
  /** What has been answered already, with the right answer to each. */
  marks: Answered[];
  /** The member's other quizzes, to see which badges are new. */
  others?: Run[];
  team?: string | null; together?: boolean;
  /** For executives checking a quiz: every answer is known and nothing is saved. */
  trial?: boolean;
};

function Confetti() {
  return <div className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.12}s`, animationDuration: `${2 + (i % 5) * 0.35}s` }} />)}</div>;
}

export function QuizGame({ id, title, steps, back, site, marks: first, others = [], team, together, trial }: Props) {
  const [marks, setMarks] = useState(first);
  // A practice round is played here only, once every answer is known.
  const [practice, setPractice] = useState<{ order: Step[]; marks: Answered[] } | null>(trial ? { order: steps, marks: [] } : null);
  const [shown, setShown] = useState<{ step: Step; picked: number } | null>(null);
  const [busy, setBusy] = useState(0);
  const [problem, setProblem] = useState("");
  const [live, setLive] = useState(false);
  const next = useRef<HTMLButtonElement>(null), heading = useRef<HTMLHeadingElement>(null);

  const list = practice?.order ?? steps, now = practice?.marks ?? marks;
  const markOf = (s: Step) => now.find((m) => m.step_id === s.id);
  const run: Run = list.map((s) => { const m = markOf(s); return m ? m.choice === m.correct : null; });
  const step = shown?.step ?? list.find((s) => !markOf(s));
  const at = step ? list.indexOf(step) : list.length;
  const mark = shown && markOf(shown.step), good = mark ? mark.choice === mark.correct : false;
  const row = (() => { let n = 0; for (let i = at; i >= 0 && run[i]; i--) n++; return n; })();

  useEffect(() => { if (shown) next.current?.focus(); }, [shown]);

  async function pick(s: Step, choice: number) {
    if (busy || shown) return;
    if (practice) {
      const correct = first.concat(marks).find((m) => m.step_id === s.id)!.correct;
      setPractice({ ...practice, marks: [...practice.marks, { step_id: s.id, choice, correct }] });
      return setShown({ step: s, picked: choice });
    }
    setBusy(choice); setProblem("");
    try {
      const r = await answerQuiz(id, s.id, choice);
      if (r.problem) setProblem(r.problem);
      else { setMarks(r.marks); setShown({ step: s, picked: choice }); }
    } catch { setProblem("That didn’t go through. Check your connection and press your answer again."); }
    setBusy(0);
  }
  function go() {
    setShown(null);
    if (finished(run)) setLive(true);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function again() {
    setPractice({ order: mixed(steps), marks: [] }); setLive(false); setShown(null);
    requestAnimationFrame(() => heading.current?.focus());
  }

  const H = trial ? "h2" : "h1";
  const right = rightIn(run), n = stars(run), each = together ? 20 : 5;
  const bar = (
    <ol className="steps-bar" role="img" aria-label={`${right} right so far, ${run.filter((r) => r !== null).length} of ${list.length} answered`}>
      {run.map((r, i) => <li key={i} className={r === null ? (i === at ? "bar-now" : "") : r ? "bar-yes" : "bar-no"}>{r === null ? "" : r ? "✓" : "✗"}</li>)}
    </ol>
  );

  if (!step) {
    const had = badgesFor(others), fresh = live && !practice ? badgesFor([...others, run]).filter((b) => !had.includes(b)) : [];
    const who = together ? "Your team" : "You";
    return (
      <div className="game stack centre">
        {live && n > 1 && <Confetti />}
        <H ref={heading} tabIndex={-1}>{n === 3 ? "Full marks!" : n === 2 ? "Great work!" : "Quiz finished!"}</H>
        <Stars n={n} />
        <p className="score"><b>{right}</b> of {list.length} right</p>
        <p className="lead">{trial ? "This was a trial, so nothing was saved." : practice ? "That was for practice, so your points stay the same." : `${who} earned ${right * each} points${team ? ` for ${team}` : ""}.`} {streak(run) > 2 && `Best run: ${streak(run)} in a row.`}</p>
        {fresh.length > 0 && <><h2>{fresh.length > 1 ? "New badges" : "New badge"}</h2><ul className="medals">{fresh.map((b) => <Badge key={b} name={b} earned />)}</ul></>}
        <div className="row middle">
          <button type="button" className="btn" onClick={again}>{trial ? "Try again" : "Play again for practice"}</button>
          {!trial && <a className="btn btn-white" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`${together ? "Our team" : "I"} got ${right} of ${list.length} in “${title}” on Bethel MYF. Can you beat ${together ? "us" : "me"}? ${site}/challenges`)}`}>Challenge a friend on WhatsApp</a>}
          <Link href={back} className="btn btn-ghost">{trial ? "Back to the quiz" : "See the team table"}</Link>
        </div>
        <details className="answers"><summary>See the answers</summary>
          <ol>{list.map((s, i) => { const m = markOf(s)!; return <li key={s.id}><b>{s.title}</b><span>{run[i] ? "✓ " : "✗ "}{s.choices[(m.correct ?? 1) - 1]}{!run[i] && `. ${together ? "Your team" : "You"} said ${s.choices[(m.choice ?? 1) - 1]}`}</span></li>; })}</ol>
        </details>
      </div>
    );
  }
  return (
    <div className="game stack">
      <div className="spread"><p>{trial ? "Trial" : practice ? "Practice" : title}</p><p><b>{at + 1}</b> of {list.length}</p></div>
      {bar}
      <H ref={heading} tabIndex={-1} className="ask">{step.title}</H>
      {together && !practice && !shown && <p>Your team gets one answer, so talk about it first.</p>}
      <div className="answers-grid">
        {step.choices.map((x, i) => {
          const c = i + 1, state = !shown ? (busy === c ? "sent" : "") : c === mark?.correct ? "yes" : c === mark?.choice ? "no" : "rest";
          return (
            <button key={x} type="button" className={`answer answer-${i} ${state && `answer-${state}`}`} disabled={Boolean(shown) || busy > 0} onClick={() => pick(step, c)}>
              <svg viewBox="0 0 100 100" aria-hidden="true"><path d={SHAPES[i]} /></svg><span>{x}</span>
              {state === "yes" && <b className="tick"><span aria-hidden="true">✓</span><span className="hear">Right answer</span></b>}
              {state === "no" && <b className="tick"><span aria-hidden="true">✗</span><span className="hear">{together ? "Your team’s answer" : "Your answer"}</span></b>}
            </button>
          );
        })}
      </div>
      <div className="told" role="status">
        {problem && <p className="notice notice-bad">{problem}</p>}
        {shown && mark && (
          <div className={`verdict ${good ? "verdict-yes" : ""}`}>
            <p className="big-word">{good ? YES[at % YES.length] : NO[at % NO.length]}</p>
            <p>
              {mark.choice !== shown.picked && `${together ? "A teammate got there first and said" : "Your first answer was already saved:"} ${step.choices[(mark.choice ?? 1) - 1]}. `}
              {good ? (practice ? "" : `+${each} points. `) : `The answer is “${step.choices[(mark.correct ?? 1) - 1]}”. `}
              {row > 1 && <b className="run-of">{row} in a row!</b>}
            </p>
          </div>
        )}
      </div>
      {shown && <p><button ref={next} type="button" className="btn" onClick={go}>{finished(run) ? "See how you did" : "Next question"}</button></p>}
    </div>
  );
}
