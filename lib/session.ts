import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getLogin } from "./auth";
import { rows } from "./db";
import type { Member, Permission, Role } from "./types";

export type { Permission, Role };

export const getMe = cache(async () => {
  const login = await getLogin();
  if (!login) return null;
  const [[member], [access]] = await Promise.all([
    rows<Member>`select * from members where user_id = ${login.userId}`,
    rows<{ role: Role | null; permissions: Permission[] }>`
      select my_role() as role, array(select permission::text from user_permissions where user_id = ${login.userId}) as permissions`,
  ]);
  const r = access.role;
  const superAdmin = r === "super_admin";
  const executive = superAdmin || r === "admin" || r === "executive";
  return {
    ...login,
    member: member ?? null,
    role: r,
    approved: r !== null,
    executive,
    admin: superAdmin || r === "admin",
    superAdmin,
    can: (p: Permission) => executive && (superAdmin || access.permissions.includes(p)),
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
