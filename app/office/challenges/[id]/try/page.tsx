import { notFound } from "next/navigation";
import { Office } from "@/components/office";
import { QuizGame } from "@/components/quiz-game";
import { Back, Empty, type Search } from "@/components/ui";
import { rows } from "@/lib/db";
import { isId } from "@/lib/format";
import { requireExecutive } from "@/lib/session";
import { siteUrl } from "@/lib/site-url";
import type { Answered, Challenge, Step } from "@/lib/types";

export const metadata = { title: "Try the quiz" };

/** The quiz as members will see it, before or after it is published. Nothing is saved. */
export default async function Try({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  await requireExecutive();
  const { id } = await params;
  if (!isId(id)) notFound();
  const [[c], steps, answers] = await Promise.all([
    rows<Challenge>`select * from challenges where id = ${id} and kind = 'quiz'`,
    rows<Step>`select * from challenge_steps where challenge_id = ${id} order by position`,
    rows<Answered>`select a.step_id, null::int as choice, a.correct from challenge_answers a join challenge_steps s on s.id = a.step_id where s.challenge_id = ${id}`,
  ]);
  if (!c) notFound();
  const back = `/office/challenges/${id}`;
  return (
    <Office title={c.title} intro="A trial, as members will see it. Nothing is saved and no points are earned." current="/office/challenges" search={searchParams} action={<Back href={back}>Back to the quiz</Back>}>
      {steps.length ? <div className="card night arena"><QuizGame id={id} title={c.title} steps={steps} marks={answers} back={back} site={siteUrl} trial /></div> : <Empty>Add a question first.</Empty>}
    </Office>
  );
}
