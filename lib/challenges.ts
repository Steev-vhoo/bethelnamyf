import type { Challenge } from "./types";

/** Who a challenge is for, in the words both the public page and the executive area use. */
export const WAYS: Record<Challenge["mode"], string> = { either: "On your own or as a team", solo: "On your own", team: "As a team" };
