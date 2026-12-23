import { parseCsv, readDate } from "./calendar.ts";

// Reads a bank of challenges, saved from Google Sheets as a CSV file. Each
// reading or question has its own row. A challenge's own details are on its
// first row, and the rows under it are left blank there.
export type BankStep = { title: string; choices: string[]; correct: number | null };
export type BankChallenge = { title: string; summary: string | null; kind: "reading" | "quiz"; mode: "either" | "solo" | "team"; starts_on: string; ends_on: string | null; steps: BankStep[] };

export function readBank(csv: string) {
  const table = parseCsv(csv), lower = table.map((r) => r.map((c) => c.toLowerCase()));
  const list: BankChallenge[] = [], problems: string[] = [];
  const top = lower.findIndex((r) => r.includes("challenge") && r.includes("reading or question"));
  if (top < 0) return { list, problems: ["There is no row with the headings Challenge and Reading or question. Choose the bank, saved as a CSV file."] };
  const col = (name: string) => lower[top].indexOf(name);
  const at = { title: col("challenge"), kind: col("type"), mode: col("who takes part"), starts: col("starts"), ends: col("ends"), summary: col("description"), step: col("reading or question"), right: col("right answer") };
  const options = lower[top].flatMap((h, i) => (/^answer \d$/.test(h) ? [i] : []));
  table.slice(top + 1).forEach((r, i) => {
    const get = (k: keyof typeof at) => r[at[k]] ?? "", title = get("title"), step = get("step");
    if (r.every((x) => !x)) return;
    const wrong = (what: string) => void problems.push(`Row ${top + i + 2} (${step || title}): ${what}`);
    if (title && title !== list.at(-1)?.title) {
      const kind = get("kind").toLowerCase(), who = get("mode").toLowerCase(), starts = readDate(get("starts"), 0), ends = readDate(get("ends"), 0);
      if (kind !== "reading" && kind !== "quiz") wrong("the type must be Reading or Quiz.");
      if (who && !["individual or team", "individual", "team"].includes(who)) wrong("who takes part must be Individual or team, Individual, or Team.");
      if (!starts || starts < "2000") wrong(`“${get("starts")}” is not a start date. Write it like 2027-02-01.`);
      if (get("ends") && (!ends || (starts && ends < starts))) wrong(`“${get("ends")}” is not an end date on or after the start.`);
      if (title.length > 80) wrong("the title is longer than 80 characters.");
      if (get("summary").length > 300) wrong("the description is longer than 300 characters.");
      if (list.some((c) => c.title.toLowerCase() === title.toLowerCase())) wrong("this title is used twice.");
      list.push({ title, summary: get("summary") || null, kind: kind === "quiz" ? "quiz" : "reading", mode: who === "team" ? "team" : who === "individual" ? "solo" : "either", starts_on: starts ?? "", ends_on: ends, steps: [] });
    }
    const c = list.at(-1);
    if (!c) return wrong("this row has no challenge above it.");
    if (!step) return wrong("the reading or question is missing.");
    if (step.length > 200) wrong("it is longer than 200 characters.");
    const choices = c.kind === "quiz" ? options.map((o) => r[o] ?? "").filter(Boolean) : [], right = choices.indexOf(get("right"));
    if (c.kind === "quiz") {
      if (choices.length < 2 || choices.length > 5 || new Set(choices).size < choices.length) wrong("a question needs two to five different answers.");
      else if (right < 0) wrong("the right answer must be the same, word for word, as one of the answers.");
      if (choices.some((x) => x.length > 120)) wrong("an answer is longer than 120 characters.");
    }
    c.steps.push({ title: step, choices, correct: c.kind === "quiz" ? right + 1 : null });
    if (c.steps.length === 401) wrong("a challenge can have at most 400 rows.");
  });
  return { list, problems };
}
