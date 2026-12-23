// Reads the fellowship's yearly calendar, saved from Google Sheets as a CSV file.
export type CalendarRow = {
  title: string; summary: string | null; held_on: string; starts_at: string | null; time_note: string | null; venue: string | null;
  lead: string | null; goal: string | null; partner: string | null; nearby: string | null; church_support: boolean; to_confirm: boolean; notes: string | null;
};
export type Calendar = { rows: CalendarRow[]; skipped: string[]; problems: string[] };

export function parseCsv(text: string) {
  const out: string[][] = [[]];
  let cell = "", quoted = false;
  const t = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (t[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") {
      out.at(-1)!.push(cell);
      cell = "";
      if (c === "\n") out.push([]);
    } else cell += c;
  }
  out.at(-1)!.push(cell);
  return out.map((r) => r.map((x) => x.replace(/\s+/g, " ").trim()));
}

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Sun 17 Jan", "17 January 2027" or "2027-01-17". Null if it is not a real date, or the weekday is wrong. */
export function readDate(text: string, year: number) {
  const iso = text.match(/^(\d{4})-(\d\d)-(\d\d)$/);
  const words = text.match(/^(?:([a-z]{3})[a-z]*\.?,? )?(\d{1,2}) ([a-z]{3})[a-z]*\.?(?:,? (\d{4}))?$/i);
  const [y, m, d] = iso ? [+iso[1], +iso[2] - 1, +iso[3]] : words ? [+(words[4] ?? year), MONTHS.indexOf(words[3].toLowerCase()), +words[2]] : [0, -1, 0];
  const date = new Date(Date.UTC(y, m, d));
  if (m < 0 || date.getUTCMonth() !== m || date.getUTCDate() !== d) return null;
  if (words?.[1] && DAYS.indexOf(words[1].toLowerCase()) !== date.getUTCDay()) return null;
  return date.toISOString().slice(0, 10);
}

/** "5:00 PM" or "17:00" becomes "17:00". Null for words such as "Right after church". */
export function readTime(text: string) {
  const m = text.match(/^(\d{1,2}):(\d\d)(?::00)?(?: ?([ap])\.?m\.?)?$/i);
  if (!m) return null;
  const h = m[3] ? (+m[1] % 12) + (m[3].toLowerCase() === "p" ? 12 : 0) : +m[1];
  return h < 24 && +m[2] < 60 && !(m[3] && +m[1] > 12) ? `${String(h).padStart(2, "0")}:${m[2]}` : null;
}

export function readCalendar(csv: string, year: number): Calendar {
  const table = parseCsv(csv);
  const lower = table.map((r) => r.map((c) => c.toLowerCase()));
  const top = lower.findIndex((r) => r.includes("date") && r.includes("programme"));
  const result: Calendar = { rows: [], skipped: [], problems: [] };
  if (top < 0) {
    result.problems.push("There is no row with the headings Date and Programme. Choose the calendar, saved as a CSV file.");
    return result;
  }
  const col = (start: string) => lower[top].findIndex((h) => h.startsWith(start));
  const at = { date: col("date"), time: col("time"), title: col("programme"), summary: col("description"), goal: col("goal"), lead: col("lead"), venue: col("venue"), partner: col("partner"), nearby: col("circuit"), support: col("church support"), status: col("status"), notes: col("notes") };
  table.slice(top + 1).forEach((r, i) => {
    const get = (k: keyof typeof at) => r[at[k]] || null;
    const date = get("date"), title = get("title");
    if ((!date && !title) || date?.toLowerCase() === "date") return;
    const where = `Row ${top + i + 2} (${title ?? date})`;
    const held_on = readDate(date ?? "", year);
    if (!held_on) return void result.problems.push(`${where}: “${date ?? ""}” is not a date in ${year}, or the weekday doesn’t match.`);
    if (!title || /^no myf programme/i.test(title)) return void result.skipped.push([date, get("nearby"), get("notes")].filter(Boolean).join(". "));
    const time = get("time"), starts_at = time && readTime(time), venue = get("venue");
    const row: CalendarRow = {
      title, held_on, starts_at, time_note: starts_at ? null : time, summary: get("summary"),
      venue: venue && /^to be (chosen|confirmed|announced)/i.test(venue) ? null : venue,
      lead: get("lead"), goal: get("goal"), partner: get("partner"), nearby: get("nearby"),
      church_support: /^yes/i.test(get("support") ?? ""), to_confirm: /confirm/i.test(get("status") ?? "") && !/^confirmed/i.test(get("status") ?? ""), notes: get("notes"),
    };
    const long = Object.entries(LIMITS).find(([k, max]) => String(row[k as keyof CalendarRow] ?? "").length > max);
    if (long) result.problems.push(`${where}: the ${long[0].replace("_", " ")} is longer than ${long[1]} characters.`);
    else result.rows.push(row);
  });
  return result;
}
// The same limits as the database.
const LIMITS = { title: 120, summary: 300, time_note: 80, venue: 120, lead: 120, goal: 60, partner: 120, nearby: 200, notes: 1000 };
