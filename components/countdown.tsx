"use client";

import { useSyncExternalStore } from "react";

const tick = (f: () => void) => { const t = setInterval(f, 1000); return () => clearInterval(t); };
const nowSecond = () => Math.floor(Date.now() / 1000);

/** Ghana time is UTC all year, so the start needs no time zone sums. */
export function Countdown({ to }: { to: string }) {
  const now = useSyncExternalStore(tick, nowSecond, () => null);
  const left = now === null ? null : Math.max(0, Math.floor(Date.parse(to) / 1000) - now);
  if (left === 0) return <p className="count-now">It’s starting now</p>;
  const parts = [["days", 86400, Infinity], ["hours", 3600, 24], ["minutes", 60, 60], ["seconds", 1, 60]] as const;
  return (
    <div className="count" role="timer" aria-live="off">
      {parts.map(([name, size, wrap]) => <div key={name}><b>{left === null ? "–" : String(Math.floor(left / size) % wrap).padStart(2, "0")}</b><span>{name}</span></div>)}
    </div>
  );
}
