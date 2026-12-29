import "server-only";
import { rows } from "./db";
import type { Run } from "./quiz";

/** Every quiz this member, or their team with them, has started. */
export const myRuns = () => rows<{ challenge_id: string; run: Run }>`
  select s.challenge_id, array_agg(m.choice = m.correct order by s.position) as run
  from challenge_steps s join challenges c on c.id = s.challenge_id left join my_marks() m on m.step_id = s.id
  where c.kind = 'quiz' and c.published group by s.challenge_id having count(m.step_id) > 0`;
