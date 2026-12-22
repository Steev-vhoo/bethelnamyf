// The fellowship is in Ghana, where local time is the same as UTC all year.
export const today = () => new Date().toISOString().slice(0, 10);
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const on = (iso: string) => new Date(iso.slice(0, 10) + "T00:00:00Z");
const f = (iso: string, o: Intl.DateTimeFormatOptions) => on(iso).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

export const longDate = (iso: string) => f(iso, { day: "numeric", month: "long", year: "numeric" });
export const weekday = (iso: string) => f(iso, { weekday: "long" });
export const tileParts = (iso: string) => ({ day: f(iso, { weekday: "short" }), n: on(iso).getUTCDate(), month: MONTHS[on(iso).getUTCMonth()].slice(0, 3) });
export const birthday = (d: number | null, m: number | null) => (d && m ? `${d} ${MONTHS[m - 1]}` : "Not given");

export function time(t: string | null) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export const when = (p: { starts_at: string | null; time_note: string | null }) => p.time_note || time(p.starts_at) || "Time to be confirmed";

export function cedis(pesewas: number) {
  const n = Math.abs(pesewas) / 100;
  const s = n.toLocaleString("en-GB", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  return `${pesewas < 0 ? "−" : ""}GH₵ ${s}`;
}

/** "1,250.50" becomes 125050. Anything unclear becomes null. */
export function toPesewas(text: string) {
  const m = text.replace(/[,\s]/g, "").match(/^(\d{1,9})(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Days until the next time this birthday comes round. */
export function daysUntil(day: number, month: number, from = today()) {
  const start = on(from).getTime();
  const y = on(from).getUTCFullYear();
  const next = [y, y + 1].map((yr) => Date.UTC(yr, month - 1, day)).find((t) => t >= start)!;
  return Math.round((next - start) / 86_400_000);
}

export const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
