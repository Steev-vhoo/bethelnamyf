import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./lib/config";

const SETTING_UP = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Bethel MYF</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;background:#251a69;color:#fff;font:18px/1.5 Arial,sans-serif;text-align:center"><h1 style="margin:0;color:#fdf500">Bethel MYF</h1><p style="margin:0">Our new site is being set up. Please come back soon.</p>`;

// Keeps people signed in: refreshes the login cookie before a page loads.
// It does not decide who may see what. Pages and the database do that.
export async function proxy(request: NextRequest) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error("The database is not connected. In Vercel, add Supabase from Storage, then redeploy.");
    return new NextResponse(SETTING_UP, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "3600" } });
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );
  await supabase.auth.getClaims();
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|logos|favicon.ico).*)"] };
