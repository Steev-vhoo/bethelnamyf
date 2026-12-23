"use client";

import { useState } from "react";
import { doStep } from "@/app/actions";
import type { Step } from "@/lib/types";

const LEARNED_MIN = 20;
export type Lesson = { step_id: string; body: string; status: "waiting" | "approved" | "again"; note: string | null };
const SAY = { waiting: "waiting for review", approved: "approved", again: "sent back to you" };
const SIGN = { waiting: "…", approved: "✓", again: "!" };

/** The days of a reading. Pressing one opens a box for what the member learned, which is what makes the day count. */
export function ReadingDays({ challenge, steps, day, done, learned, together }: {
  challenge: string; steps: Step[]; day: number; done: string[]; learned: Record<string, Lesson>; together: boolean;
}) {
  const now = steps.find((s) => s.position === day);
  const [open, setOpen] = useState(now && !learned[now.id] ? now.id : "");
  const step = steps.find((s) => s.id === open);
  const mine = step && learned[step.id];
  return (
    <>
      <ol className="days">
        {steps.map((s) => {
          const wrote = learned[s.id]?.status, team = !wrote && done.includes(s.id), label = `Day ${s.position}, ${s.title}`;
          if (s.position > day) return <li key={s.id}><span className="day day-shut" title={s.title} role="img" aria-label={`${label}, not open yet`}>{s.position}</span></li>;
          return (
            <li key={s.id}>
              <button type="button" className={`day ${wrote ? `day-${wrote}` : team ? "day-team" : s.position === day ? "day-now" : ""}`} title={s.title} aria-expanded={s.id === open}
                aria-label={`${label}${wrote ? `, ${SAY[wrote]}` : team ? (together ? ", read by your team" : ", read") : ""}`} onClick={() => setOpen(s.id === open ? "" : s.id)}>{wrote ? SIGN[wrote] : s.position}</button>
            </li>
          );
        })}
      </ol>
      {step && mine?.status === "approved" && <div className="learn"><p><b>What you learned from {step.title}</b></p><p className="wrote">{mine.body}</p><p>✓ Approved</p></div>}
      {step && mine?.status !== "approved" && (
        <form action={doStep} className="learn" key={step.id}>
          <input type="hidden" name="challenge" value={challenge} /><input type="hidden" name="step" value={step.id} />
          <label htmlFor={`l-${step.id}`}>What did you learn from {step.title}?</label>
          {mine?.status === "again" && <p className="sent-back"><b>An executive asks:</b> {mine.note}</p>}
          <textarea id={`l-${step.id}`} name="learned" rows={5} required maxLength={2000} defaultValue={mine?.body} aria-describedby={`h-${step.id}`}
            onInput={(e) => e.currentTarget.setCustomValidity("")}
            onInvalid={(e) => e.currentTarget.setCustomValidity("Write a sentence or two about what you learned.")} />
          <p className="small" id={`h-${step.id}`}>A sentence or two, in your own words. Only you and the executives can read it.{mine?.status === "waiting" ? " It’s waiting for an executive to review it. You can still change it." : " An executive reviews it before the points count."}</p>
          <p><button className="btn" onClick={(e) => {
            const box = e.currentTarget.form!.elements.namedItem("learned") as HTMLTextAreaElement;
            box.setCustomValidity(box.value.trim().length < LEARNED_MIN ? "Write a sentence or two about what you learned." : "");
          }}>{mine ? (mine.status === "again" ? "Send again" : "Save my changes") : `Submit ${step.title}`}</button></p>
        </form>
      )}
    </>
  );
}
