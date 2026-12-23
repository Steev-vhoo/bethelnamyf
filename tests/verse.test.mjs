import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterOf, isVerseDay, passageId, verseIds, verseOn } from "../lib/verse.ts";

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

test("every reference can be asked for in other versions", async () => {
  const all = (await import("../lib/verses.json", { with: { type: "json" } })).default;
  for (const v of all) assert.match(passageId(v.ref), /^[1-3A-Z]{3}\.\d+\.\d+(-[1-3A-Z]{3}\.\d+\.\d+)?$/, v.ref);
  assert.equal(passageId("1 Corinthians 13:4-5"), "1CO.13.4-1CO.13.5");
});

test("the chapter knows which verses to mark", () => {
  assert.deepEqual(verseIds("Psalm 23:1-3"), ["PSA.23.1", "PSA.23.2", "PSA.23.3"]);
  assert.deepEqual(verseIds("John 3:16"), ["JHN.3.16"]);
  assert.equal(chapterOf("1 Corinthians 12:27"), "1 Corinthians 12");
});
