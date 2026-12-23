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
