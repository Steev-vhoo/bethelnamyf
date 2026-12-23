import { test } from "node:test";
import assert from "node:assert/strict";
import { readCalendar, readDate, readTime } from "../lib/calendar.ts";

test("dates are real, in the right year, on the right weekday", () => {
  assert.equal(readDate("Sun 17 Jan", 2027), "2027-01-17");
  assert.equal(readDate("Sunday, 5 September 2027", 2030), "2027-09-05");
  assert.equal(readDate("2027-02-28", 2020), "2027-02-28");
  for (const bad of ["Sun 17 Jan 2026", "Mon 17 Jan", "31 Apr", "29 Feb", "17/01/2027", "", "Sun"]) assert.equal(readDate(bad, 2027), null, bad);
});

test("times", () => {
  assert.deepEqual(["5:00 PM", "12:30 am", "12:00 PM", "17:00", "Right after church", "25:00", "13:00 PM"].map(readTime), ["17:00", "00:30", "12:00", "17:00", null, null, null]);
});

test("reads a calendar the way Google Sheets saves it", () => {
  const c = readCalendar(`\uFEFFMy Calendar,,,,,,\r\nDate,Time,Programme,Description,Venue,Status,Notes\r\nSun 3 Jan,,No MYF programme,,,Planned,Rest\r\nSun 17 Jan,5:00 PM,"Before You Say ""I Do""","Drinks, games\nand music",Hall,To confirm,\r\nSun 7 Mar,Right after church,Bazaar,,To be chosen,Planned,\r\n,,,,,,`, 2027);
  assert.deepEqual(c.problems, []);
  assert.deepEqual(c.skipped, ["Sun 3 Jan. Rest"]);
  assert.equal(c.rows.length, 2);
  const [a, b] = c.rows;
  assert.deepEqual([a.title, a.summary, a.held_on, a.starts_at, a.time_note, a.to_confirm], ['Before You Say "I Do"', "Drinks, games and music", "2027-01-17", "17:00", null, true]);
  assert.deepEqual([b.starts_at, b.time_note, b.venue, b.to_confirm], [null, "Right after church", null, false]);
});

test("mistakes are reported, not guessed", () => {
  assert.equal(readCalendar("a,b\n1,2", 2027).problems.length, 1);
  assert.match(readCalendar("Date,Programme\nSun 17 Jan,Quiz", 2028).problems[0], /^Row 2 \(Quiz\)/);
});
