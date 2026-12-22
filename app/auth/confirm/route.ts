import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { finish } from "@/lib/messages";
import { db } from "@/lib/supabase";

// Where the links in our emails arrive.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const recovery = q.get("type") === "recovery";
  const { error } = await (await db()).auth.verifyOtp({ token_hash: q.get("token_hash") ?? "", type: recovery ? "recovery" : "email" });
  if (error) finish(recovery ? "/forgot" : "/sign-in", "link");
  redirect(recovery ? "/new-password" : "/join");
}
