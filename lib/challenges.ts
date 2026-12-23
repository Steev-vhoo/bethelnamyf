import type { Challenge } from "./types";

/** Who a challenge is for, in the same words everywhere. */
export const WAYS: Record<Challenge["mode"], string> = { either: "Individual or team", solo: "Individual", team: "Team" };
