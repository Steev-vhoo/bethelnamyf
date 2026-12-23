import { test } from "node:test";
import assert from "node:assert/strict";
import { isVerseDay, verseOn } from "../lib/verse.ts";

test("a different verse every day for a year, and the same one all day", () => {
  const days = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  assert.equal(new Set(days.map((d) => verseOn(d).ref)).size, 366);
  assert.deepEqual(verseOn("2027-01-01"), verseOn("2027-01-01"));
  for (const d of days) { const v = verseOn(d); assert.ok(v.text.length <= 290 && /[.!?]$/.test(v.text), v.ref); }
});

test("only real days that have come", () => {
  for (const d of ["2026-12-01", "2026-12-23"]) assert.ok(isVerseDay(d, "2026-12-23"), d);
  for (const d of ["2026-12-24", "2026-11-30", "2027-02-31", "2026-13-01", "x", ""]) assert.ok(!isVerseDay(d, "2027-12-23") || d === "2026-12-24", d);
  assert.ok(!isVerseDay("2026-12-24", "2026-12-23"));
});
