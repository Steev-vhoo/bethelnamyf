import { Icon } from "@/components/icon";
import { redirect } from "next/navigation";
import { saveLink, setPermission, setRole } from "@/app/actions";
import { Face } from "@/components/face";
import { Office } from "@/components/office";
import { Field, Hidden, type Search } from "@/components/ui";
import { requireExecutive, type Permission, type Role } from "@/lib/session";
import type { SiteLink } from "@/lib/types";
import { rows } from "@/lib/db";

export const metadata = { title: "Roles and access" };
const ROLES: [Role, string][] = [["member", "Member"], ["executive", "Executive"], ["admin", "Admin"], ["super_admin", "Super admin"]];
const PERMS: [Permission, string][] = [["fellowship_finances", "Fellowship finances"], ["shop_manager", "Shop manager"], ["shop_finances", "Shop finances"]];
const CAN: [string, string][] = [
  ["Super admin", "Everything, including appointing admins, giving money and shop access, and setting the mobile money number"],
  ["Admin", "Approve accounts, choose who is an executive, and everything an executive can do"],
  ["Executive", "Manage members, programmes, attendance and challenges"],
  ["Member", "Use the member area and manage their own profile"],
];
const LINKS = [["facebook", "Facebook page"], ["tiktok", "TikTok page"], ["whatsapp", "WhatsApp group, for approved members only"]];

export default async function Access({ searchParams }: { searchParams: Search }) {
  const me = await requireExecutive();
  if (!me.admin) redirect("/office");
  const [people, roles, perms, links] = await Promise.all([
    rows<{ user_id: string; first_name: string; last_name: string }>`select user_id, first_name, last_name from members where user_id is not null and status in ('active', 'away') order by first_name`,
    rows<{ user_id: string; role: Role }>`select * from user_roles`,
    rows<{ user_id: string; permission: Permission }>`select user_id, permission from user_permissions`,
    rows<SiteLink>`select name, url from site_links`,
  ]);
  const roleOf = new Map(roles.map((r) => [r.user_id, r.role]));
  const supers = roles.filter((r) => r.role === "super_admin").length;
  return (
    <Office title="Roles and access" intro="Money access is given to people by name, not by role." current="/office/access" search={searchParams}>
      {supers < 2 && <p className="notice notice-bad">There is only one super admin. Appoint a second, so the fellowship is never locked out.</p>}
      <div className="card">
        <h2><Icon of="key" />People with a sign-in</h2>
        <ul className="list">
          {people.map((p) => {
            const uid = p.user_id;
            const role = roleOf.get(uid) ?? "member";
            const high = role === "admin" || role === "super_admin";
            const who = `${p.first_name} ${p.last_name}`;
            return (
              <li key={uid}>
                <Face name={who} /><b className="grow">{who}{uid === me.userId && " (you)"}</b>
                <span className={`badge ${role === "member" ? "" : "badge-wait"}`}>{ROLES.find(([r]) => r === role)![1]}</span>
                {!me.superAdmin && PERMS.map(([perm, label]) => role !== "member" && (role === "super_admin" || perms.some((x) => x.user_id === uid && x.permission === perm)) && <span key={perm} className="badge">{label}</span>)}
                {(me.superAdmin || !high) && <details className="wide"><summary aria-label={`Change access for ${who}`}><Icon of="pencil" />Change</summary><div className="stack tight">
                  <form action={setRole} className="row"><Hidden id={uid} /><select name="role" defaultValue={role} aria-label={`Role for ${who}`} style={{ width: 160 }}>{ROLES.filter(([r]) => me.superAdmin || r === "member" || r === "executive").map(([r, t]) => <option key={r} value={r}>{t}</option>)}</select><button className="btn btn-small btn-line">Save</button></form>
                  {me.superAdmin && role === "super_admin" && <p className="muted small">A super admin can always open fellowship finances, the shop and shop finances.</p>}
                  {me.superAdmin && (role === "executive" || role === "admin") && <div className="row">{PERMS.map(([perm, label]) => {
                    const has = perms.some((x) => x.user_id === uid && x.permission === perm);
                    return <form key={perm} action={setPermission}><Hidden id={uid} permission={perm} grant={has ? "no" : "yes"} /><button className={`btn btn-small ${has ? "here" : "btn-line"}`} aria-label={`${has ? "Remove" : "Give"} ${label}: ${who}`}>{has ? `✓ ${label}` : `Give ${label.toLowerCase()}`}</button></form>;
                  })}</div>}
                </div></details>}
              </li>
            );
          })}
        </ul>
        <p className="muted">Every change is recorded with a name and date.</p>
      </div>
      <div className="grid">
        <div className="card"><h2><Icon of="info" />What each role can do</h2><ul className="list">{CAN.map(([r, t]) => <li key={r}><div><b>{r}</b><p>{t}</p></div></li>)}</ul></div>
        <div className="card">
          <h2><Icon of="globe" />Links</h2>
          {LINKS.map(([name, label]) => <form key={name} action={saveLink} className="row"><Hidden name={name} /><div className="grow"><Field label={label}><input name="url" type="url" pattern="https://.*" placeholder="https://" defaultValue={links.find((l) => l.name === name)?.url ?? ""} /></Field></div><button className="btn btn-line" style={{ alignSelf: "flex-end" }}>Save</button></form>)}
        </div>
      </div>
    </Office>
  );
}
