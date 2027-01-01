"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";
import { MONTHS } from "@/lib/format";

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};
const named = (month: string) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

/** Moves between months, one at a time or from a list. now is this month. */
export function MonthPick({ month, now, path }: { month: string; now: string; path: string }) {
  const router = useRouter();
  const all = Array.from({ length: 26 }, (_, i) => shift(now, 1 - i));
  const to = (m: string) => `${path}?month=${m}`;
  return (
    <div className="months">
      <Link href={to(shift(month, -1))} aria-label={`Back to ${named(shift(month, -1))}`}><Icon of="next" /></Link>
      <select key={month} aria-label="Month" defaultValue={month} onChange={(e) => router.push(to(e.target.value))}>
        {(all.includes(month) ? all : [month, ...all]).map((m) => <option key={m} value={m}>{named(m)}</option>)}
      </select>
      <Link href={to(shift(month, 1))} aria-label={`On to ${named(shift(month, 1))}`}><Icon of="next" /></Link>
    </div>
  );
}
