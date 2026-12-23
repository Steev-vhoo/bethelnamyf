import "server-only";
import { withinLimit } from "./auth";
import { mailReady, sendNote } from "./mail";
import { pool } from "./pool";

// These run after the page has answered, so a slow or failed email never stops
// a lesson or a review. Addresses are read here, on the server, and never shown.

type Lesson = { title: string; challenge_id: string; writer: string };

const quietly = async (what: string, work: () => Promise<unknown>) => {
  if (!mailReady) return;
  try { await work(); } catch (e) { console.error(`${what} not sent:`, (e as { code?: string }).code ?? (e as Error).name); }
};

const lessonOf = async (step: string, member: string) => (await pool.query<Lesson>(
  `select s.title, s.challenge_id, m.first_name || ' ' || m.last_name as writer
   from public.challenge_steps s, public.members m where s.id = $1 and m.id = $2`, [step, member])).rows[0];

/** Tells executives a lesson is waiting. At most once in two hours, to spare them and the daily limit that sign-in codes share. */
export const tellReviewers = (step: string, member: string) => quietly("Lesson alert", async () => {
  if (!(await withinLimit("lesson-alert", 1, 7200))) return;
  const lesson = await lessonOf(step, member);
  const { rows: to } = await pool.query<{ email: string; first_name: string; waiting: number }>(
    `select u.email, m.first_name, (select count(*)::int from public.challenge_learnings l where l.status = 'waiting' and l.member_id <> m.id) as waiting
     from public.user_roles r join public.members m on m.user_id = r.user_id join public.auth_users u on u.id = r.user_id
     where r.role in ('executive', 'admin', 'super_admin') and m.status = 'active' and m.lesson_emails and m.id <> $1`, [member]);
  const sent = await Promise.allSettled(to.map((p) => sendNote(p.email, {
    subject: p.waiting === 1 ? "A lesson is waiting for review" : `${p.waiting} lessons are waiting for review`,
    lines: [`Hello ${p.first_name},`, `${lesson.writer} wrote what they learned from ${lesson.title}.${p.waiting > 1 ? ` In all, ${p.waiting} lessons are waiting for review.` : ""}`],
    button: ["Review lessons", `/office/challenges/${lesson.challenge_id}#learned`],
  })));
  const lost = sent.filter((s) => s.status === "rejected").length;
  if (lost) console.error(`Lesson alert not sent to ${lost} of ${to.length}`);
});

/** Tells a member that their lesson was approved, or what to add. */
export const tellWriter = (step: string, member: string, approved: boolean, note: string) => quietly("Review email", async () => {
  const { rows: [p] } = await pool.query<{ email: string; first_name: string }>(
    `select u.email, m.first_name from public.members m join public.auth_users u on u.id = m.user_id where m.id = $1 and m.status = 'active' and m.lesson_emails`, [member]);
  if (!p) return;
  const { title, challenge_id } = await lessonOf(step, member);
  await sendNote(p.email, {
    subject: approved ? `Your lesson from ${title} was approved` : `Please add to your lesson from ${title}`,
    lines: approved
      ? [`Hello ${p.first_name},`, `An executive approved what you learned from ${title}. The points now count. Keep reading!`]
      : [`Hello ${p.first_name},`, `An executive read what you learned from ${title} and asks:`, `“${note}”`, "Add to your lesson and send it again."],
    button: [approved ? "See the challenge" : "Change my lesson", `/challenges#c-${challenge_id}`],
  });
});
