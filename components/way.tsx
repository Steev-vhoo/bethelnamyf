import { WAYS } from "@/lib/challenges";
import type { Challenge } from "@/lib/types";

/** The label that says whether a challenge is for individuals, teams or both. One dot is a person, three are a team. */
export const Way = ({ mode }: { mode: Challenge["mode"] }) => (
  <span className={`way way-${mode}`}>
    <span className="way-dots" aria-hidden="true">{mode !== "team" && <span><i /></span>}{mode !== "solo" && <span><i /><i /><i /></span>}</span>
    {WAYS[mode]}
  </span>
);
