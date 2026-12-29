// How a quiz is scored for fun. Points are counted in the database, not here.
/** The answers to one quiz in the order of its questions: right, wrong, or not answered yet. */
export type Run = (boolean | null)[];

export const rightIn = (run: Run) => run.filter(Boolean).length;
export const finished = (run: Run) => run.length > 0 && run.every((r) => r !== null);
/** One star for finishing, two for seven in ten, three for getting everything right. */
export const stars = (run: Run) => (!finished(run) ? 0 : rightIn(run) === run.length ? 3 : rightIn(run) >= run.length * 0.7 ? 2 : 1);
/** The most right answers in a row. */
export const streak = (run: Run) => run.reduce<{ now: number; best: number }>((s, r) => { const now = r ? s.now + 1 : 0; return { now, best: Math.max(s.best, now) }; }, { now: 0, best: 0 }).best;

export const BADGES = [
  { name: "First finish", how: "Finish a quiz", earned: (all: Run[]) => all.some(finished) },
  { name: "Five in a row", how: "Get five right in a row", earned: (all: Run[]) => all.some((r) => streak(r) >= 5) },
  { name: "Full marks", how: "Get every question right", earned: (all: Run[]) => all.some((r) => stars(r) === 3) },
  { name: "Regular", how: "Finish 5 quizzes", earned: (all: Run[]) => all.filter(finished).length >= 5 },
  { name: "Star collector", how: "Collect 20 stars", earned: (all: Run[]) => all.reduce((n, r) => n + stars(r), 0) >= 20 },
  { name: "Quiz champion", how: "Finish 15 quizzes", earned: (all: Run[]) => all.filter(finished).length >= 15 },
];
export const badgesFor = (all: Run[]) => BADGES.filter((b) => b.earned(all)).map((b) => b.name);

/** The same things in a new order. */
export function mixed<T>(things: T[]) {
  const out = [...things];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
