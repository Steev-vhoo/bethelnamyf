import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Database } from "./database.types";
import { db } from "./supabase";

export type Role = Database["public"]["Enums"]["app_role"];
export type Permission = Database["public"]["Enums"]["permission"];

export const getMe = cache(async () => {
  const supabase = await db();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  const userId = data.claims.sub;
  const [member, role, permissions] = await Promise.all([
    supabase.from("members").select("*").eq("user_id", userId).maybeSingle(),
    supabase.rpc("my_role"),
    supabase.from("user_permissions").select("permission").eq("user_id", userId),
  ]);
  if (member.error || role.error || permissions.error) throw new Error("Could not load your account");
  const r = role.data as Role | null;
  const superAdmin = r === "super_admin";
  const executive = superAdmin || r === "admin" || r === "executive";
  return {
    userId,
    email: String(data.claims.email ?? ""),
    member: member.data,
    role: r,
    approved: r !== null,
    executive,
    admin: superAdmin || r === "admin",
    superAdmin,
    can: (p: Permission) => executive && (superAdmin || permissions.data.some((x) => x.permission === p)),
  };
});

export async function requireUser() {
  return (await getMe()) ?? redirect("/sign-in");
}
export async function requireExecutive() {
  const me = await requireUser();
  if (!me.executive) redirect("/member");
  return me;
}
