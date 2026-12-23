"use client";

import { useEffect, useSyncExternalStore } from "react";

// The basket lives in the shopper's own browser until they order. Its id becomes
// the order's, so pressing the button twice still makes one order.
export type Basket = { id: string; lines: Record<string, number> };
const KEY = "myf-basket", CHANGED = "myf-basket-changed";
let memory = ""; // For browsers that refuse storage.

function read() {
  try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
}
function write(b: Basket | null) {
  memory = b ? JSON.stringify(b) : "";
  try { if (b) localStorage.setItem(KEY, memory); else localStorage.removeItem(KEY); } catch { /* memory has it */ }
  dispatchEvent(new Event(CHANGED));
}
function parse(raw: string): Basket | null {
  try {
    const b = JSON.parse(raw);
    return typeof b?.id === "string" && b.lines && typeof b.lines === "object" ? b : null;
  } catch { return null; }
}
const listen = (f: () => void) => {
  addEventListener(CHANGED, f); addEventListener("storage", f);
  return () => { removeEventListener(CHANGED, f); removeEventListener("storage", f); };
};

export function useBasket() {
  const basket = parse(useSyncExternalStore(listen, read, () => ""));
  const set = (option: string, quantity: number) => {
    const now = parse(read()) ?? { id: crypto.randomUUID(), lines: {} };
    const lines = { ...now.lines, [option]: quantity };
    if (quantity < 1) delete lines[option];
    write(Object.keys(lines).length ? { ...now, lines } : null);
  };
  return { basket, set };
}

/** On the order's page: empties the basket that became this order, and no other. */
export function EmptyBasket({ id }: { id: string }) {
  useEffect(() => { if (parse(read())?.id === id) write(null); }, [id]);
  return null;
}
