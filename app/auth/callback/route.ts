import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { finish } from "@/lib/messages";
import { db } from "@/lib/supabase";

// Where Google sends people back to.
export async function GET(request: NextRequest) {
  const { error } = await (await db()).auth.exchangeCodeForSession(request.nextUrl.searchParams.get("code") ?? "");
  if (error) finish("/sign-in", "wrong");
  redirect("/member");
}
