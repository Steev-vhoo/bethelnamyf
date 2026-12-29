import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { QuizGame } from "@/components/quiz-game";
import { Site } from "@/components/site";
import { rows } from "@/lib/db";
import { isId, today } from "@/lib/format";
import { myRuns } from "@/lib/quiz-runs";
import { requireUser } from "@/lib/session";
import { siteUrl } from "@/lib/site-url";
import type { Answered, Challenge, Step } from "@/lib/types";

export const metadata = { title: "Quiz" };

/** A quiz as a game. Anyone who can't play yet goes back to the challenge, which says why. */
export default async function Play({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const me = await requireUser();
  if (!me.approved) redirect("/member");
  const [[c], steps, marks, runs, [entry]] = await Promise.all([
    rows<Challenge>`select * from challenges where id = ${id} and kind = 'quiz' and published`,
    rows<Step>`select * from challenge_steps where challenge_id = ${id} order by position`,
    rows<Answered>`select m.* from my_marks() m join challenge_steps s on s.id = m.step_id where s.challenge_id = ${id}`,
    myRuns(),
    rows<{ as_team: boolean }>`select as_team from challenge_entries where challenge_id = ${id}`,
  ]);
  if (!c) notFound();
  const team = me.member?.team?.trim() || null, together = c.mode === "team" || (c.mode === "either" && entry?.as_team === true);
  const all = steps.length > 0 && marks.length === steps.length;
  const shut = c.starts_on > today() || (c.ends_on !== null && c.ends_on < today());
  if (!all && (shut || !steps.length || (c.mode === "either" && !entry) || (together && !team))) redirect(`/challenges#c-${id}`);
  return (
    <Site current="/challenges">
      <section className="section night arena"><div className="wrap stack">
        <p><Link href={`/challenges#c-${id}`} className="textlink">All challenges</Link></p>
        <QuizGame id={id} title={c.title} steps={steps} marks={marks} others={runs.filter((r) => r.challenge_id !== id).map((r) => r.run)} team={team} together={together} back="/challenges#teams" site={siteUrl} />
      </div></section>
    </Site>
  );
}
