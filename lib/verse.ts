import verses from "./verses.json" with { type: "json" };

// King James Version, which is free to share. Quotations stop at a full stop.
// The order was mixed once and is fixed, so a day's verse never changes and
// none comes back for over a year. Add new ones only at the end of the file.
export type Verse = { ref: string; text: string };

const DAY = 86_400_000;
export const FIRST_DAY = "2026-12-01";

export const verseOn = (date: string): Verse => verses[Math.floor(Date.parse(date) / DAY) % verses.length];

/** A real day, from when this began up to today. */
export const isVerseDay = (date: string, today: string) =>
  /^\d{4}-\d\d-\d\d$/.test(date) && date >= FIRST_DAY && date <= today && new Date(Date.parse(date) || 0).toISOString().startsWith(date);

/** The pictures: for posts, for a phone's status or story, and for link previews. */
export const SHAPES = { square: [1080, 1080], story: [1080, 1920], wide: [1200, 630] } as const;
export type Shape = keyof typeof SHAPES;

const BOOKS: Record<string, string> = {
  Genesis: "GEN", Exodus: "EXO", Numbers: "NUM", Deuteronomy: "DEU", Joshua: "JOS", Ruth: "RUT", "1 Samuel": "1SA", "2 Samuel": "2SA", "1 Chronicles": "1CH", "2 Chronicles": "2CH", Nehemiah: "NEH", Job: "JOB", Psalm: "PSA", Proverbs: "PRO", Ecclesiastes: "ECC",
  Isaiah: "ISA", Jeremiah: "JER", Lamentations: "LAM", Ezekiel: "EZK", Daniel: "DAN", Joel: "JOL", Micah: "MIC", Nahum: "NAM", Habakkuk: "HAB", Zephaniah: "ZEP", Zechariah: "ZEC", Malachi: "MAL",
  Matthew: "MAT", Mark: "MRK", Luke: "LUK", John: "JHN", Acts: "ACT", Romans: "ROM", "1 Corinthians": "1CO", "2 Corinthians": "2CO", Galatians: "GAL", Ephesians: "EPH", Philippians: "PHP", Colossians: "COL", "1 Thessalonians": "1TH", "2 Thessalonians": "2TH",
  "1 Timothy": "1TI", "2 Timothy": "2TI", Titus: "TIT", Hebrews: "HEB", James: "JAS", "1 Peter": "1PE", "2 Peter": "2PE", "1 John": "1JN", "3 John": "3JN", Jude: "JUD", Revelation: "REV",
};

/** "John 3:16-17" the way API.Bible writes it: "JHN.3.16-JHN.3.17". */
export function passageId(ref: string) {
  const [, book, chapter, from, to] = /^(.+) (\d+):(\d+)(?:-(\d+))?$/.exec(ref) ?? [];
  if (!BOOKS[book]) throw new Error(`Unknown reference ${ref}`);
  const at = (v: string) => `${BOOKS[book]}.${chapter}.${v}`;
  return to ? `${at(from)}-${at(to)}` : at(from);
}

/** The NIV sends "Psalm 121" (and sometimes "BOOK II") ahead of a psalm's first verse. Those are headings, not the verse. */
export const withoutLabel = (text: string) => text.replace(/^(BOOK [IVX]+( Psalms \d+[–—-]\d+)? )?Psalm \d+ /i, "");

/** "John 3:16" is in "John 3". */
export const chapterOf = (ref: string) => ref.split(":")[0];

/** Every verse in a reference: "John 3:16-17" is JHN.3.16 and JHN.3.17. */
export function verseIds(ref: string) {
  const [from, to = from] = passageId(ref).split("-");
  const [book, chapter, a] = from.split("."), b = Number(to.split(".")[2]);
  return Array.from({ length: b - Number(a) + 1 }, (_, i) => `${book}.${chapter}.${Number(a) + i}`);
}
