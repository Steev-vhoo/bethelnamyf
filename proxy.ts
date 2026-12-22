import { NextResponse } from "next/server";

const SETTING_UP = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Bethel MYF</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;background:#251a69;color:#fff;font:18px/1.5 Arial,sans-serif;text-align:center"><h1 style="margin:0;color:#fdf500">Bethel MYF</h1><p style="margin:0">Our new site is being set up. Please come back soon.</p>`;

// Until a database is connected, show a holding page in place of an error.
// This does not decide who may see what. Pages and the database do that.
export function proxy() {
  if (process.env.DATABASE_URL) return NextResponse.next();
  console.error("The database is not connected. In Vercel, add Neon from Storage, then redeploy.");
  return new NextResponse(SETTING_UP, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "3600" } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|logos|favicon.ico).*)"] };
