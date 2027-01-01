"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import { isCounted, plain } from "@/lib/counted";

const clean = (e: BeforeSendEvent) => (isCounted(new URL(e.url).pathname) ? { ...e, url: plain(e.url) } : null);

/** Counts visits to public pages with Vercel Web Analytics. On other pages it isn't there at all. */
export const Visits = () => (isCounted(usePathname()) ? <Analytics beforeSend={clean} /> : null);
