import { test } from "node:test";
import assert from "node:assert/strict";
import { readBank } from "../lib/bank.ts";

const top = "Challenge,Type,Who takes part,Starts,Ends,Description,Reading or question,Answer 1,Answer 2,Answer 3,Right answer,Where to check";

test("a bank: details on the first row, one reading or question on each", () => {
  const b = readBank(`\uFEFF${top}\r\nTwo days,Reading,,2027-02-01,,"Short, and good",Jude 1,,,,,\r\n,,,,,,Titus 1,,,,,\r\n,,,,,,,,,,,\r\nQuick quiz,Quiz,Team,2027-02-08,2027-02-14,,Pick B,A,B,,B,Somewhere`);
  assert.deepEqual(b.problems, []);
  assert.deepEqual(b.list, [
    { title: "Two days", summary: "Short, and good", kind: "reading", mode: "either", starts_on: "2027-02-01", ends_on: null, steps: [{ title: "Jude 1", choices: [], correct: null }, { title: "Titus 1", choices: [], correct: null }] },
    { title: "Quick quiz", summary: null, kind: "quiz", mode: "team", starts_on: "2027-02-08", ends_on: "2027-02-14", steps: [{ title: "Pick B", choices: ["A", "B"], correct: 2 }] },
  ]);
});

test("mistakes in a bank are reported with their row", () => {
  const one = (row) => readBank(`${top}\n${row}`).problems;
  assert.match(readBank("a,b").problems[0], /no row with the headings/);
  assert.match(one("Q,Quiz,Team,2027-02-08,,,Pick,A,B,,C,")[0], /^Row 2 \(Pick\): the right answer/);
  assert.match(one("Q,Quiz,Team,2027-02-08,,,Pick,A,A,,A,")[0], /different answers/);
  assert.match(one("Q,Quiz,Team,8 Feb,,,Pick,A,B,,A,")[0], /not a start date/);
  assert.match(one("Q,Quiz,Team,2027-02-08,2027-02-01,,Pick,A,B,,A,")[0], /not an end date/);
  assert.match(one("Q,Game,Team,2027-02-08,,,Pick,A,B,,A,")[0], /Reading or Quiz/);
  assert.match(one("Q,Quiz,Everyone,2027-02-08,,,Pick,A,B,,A,")[0], /who takes part/);
  assert.match(one(",,,,,,Pick,A,B,,A,")[0], /no challenge above/);
});
