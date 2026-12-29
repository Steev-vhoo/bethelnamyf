import { test } from "node:test";
import assert from "node:assert/strict";
import { badgesFor, stars, streak } from "../lib/quiz.ts";

const run = (s) => [...s].map((c) => ({ y: true, n: false, "-": null })[c]);

test("stars: one for finishing, two for seven in ten, three for all", () => {
  assert.deepEqual(["", "yyyyyyyyy-", "nnnnnnnnnn", "yyyyyynnnn", "yyyyyyynnn", "yyyyyyyyyy"].map((s) => stars(run(s))), [0, 0, 1, 1, 2, 3]);
});

test("a streak is broken by a wrong answer or a gap", () => {
  assert.deepEqual(["", "nnn", "yynyyyn", "yyyy-yyy"].map((s) => streak(run(s))), [0, 0, 3, 4]);
});

test("badges", () => {
  assert.deepEqual(badgesFor([]), []);
  assert.deepEqual(badgesFor([run("yyyyy-----")]), ["Five in a row"]);
  assert.deepEqual(badgesFor([run("nyn")]), ["First finish"]);
  assert.deepEqual(badgesFor([run("yyyyy")]), ["First finish", "Five in a row", "Full marks"]);
  assert.deepEqual(badgesFor(Array(4).fill(run("yn"))), ["First finish"]);
  assert.deepEqual(badgesFor(Array(5).fill(run("yn"))), ["First finish", "Regular"]);
  assert.deepEqual(badgesFor(Array(15).fill(run("yyn"))), ["First finish", "Regular", "Quiz champion"]);
  assert.ok(badgesFor(Array(7).fill(run("yy"))).includes("Star collector"));
});
