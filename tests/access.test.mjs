// Signs in as each kind of person and checks what the database lets them do.
// These go straight to the database, so they hold whatever the website does.
// Run `npm run db:reset` first: the tests change the sample data.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!/localhost|127\.0\.0\.1/.test(URL ?? "")) {
  throw new Error("These tests change data, so they only run against a local database.");
}
const fresh = () => createClient(URL, KEY, { auth: { persistSession: false } });
const as = {};
const ids = {};

async function signIn(name) {
  const c = fresh();
  const { data, error } = await c.auth.signInWithPassword({ email: `${name}@example.com`, password: "sample-password" });
  assert.ifError(error);
  as[name] = c;
  ids[name] = data.user.id;
}
const rows = async (q) => { const { data, error } = await q; assert.ifError(error); return data; };
const refused = async (q, what) => {
  const { data, error } = await q;
  assert.ok(error || (Array.isArray(data) && data.length === 0), `${what} should be refused`);
};

before(async () => {
  as.visitor = fresh();
  for (const n of ["super", "super2", "admin", "finance", "exec", "member"]) await signIn(n);
});

test("visitors see published programmes and totals, and nothing private", async () => {
  const p = await rows(as.visitor.from("programmes").select("title"));
  assert.ok(p.length >= 4 && !p.some((x) => x.title.includes("planning")));
  for (const t of ["members", "user_roles", "user_permissions", "programme_parts", "rsvps", "attendance", "finance_entries", "dues_rates", "audit_log"])
    await refused(as.visitor.from(t).select("*"), `visitor reading ${t}`);
  const links = await rows(as.visitor.from("site_links").select("name"));
  assert.deepEqual(links.map((l) => l.name).sort(), ["facebook", "tiktok"]);
  const stats = await rows(as.visitor.rpc("public_stats"));
  assert.equal(stats.members, 8);
  for (const b of await rows(as.visitor.rpc("birthdays_this_month")))
    assert.deepEqual(Object.keys(b).sort(), ["birth_day", "birth_month", "first_name"]);
  await refused(as.visitor.rpc("my_dues", { for_year: 2026 }), "visitor reading dues");
});

test("birthdays need consent", async () => {
  await rows(as.member.from("members").update({ feature_birthday: false }).eq("user_id", ids.member).select());
  let b = await rows(as.visitor.rpc("birthdays_this_month"));
  assert.ok(!b.some((x) => x.first_name === "Abena"));
  await rows(as.member.from("members").update({ feature_birthday: true }).eq("user_id", ids.member).select());
});

test("a member sees only their own record, parts and dues", async () => {
  assert.equal((await rows(as.member.from("members").select("*"))).length, 1);
  assert.equal((await rows(as.member.from("programme_parts").select("*"))).length, 1);
  const money = await rows(as.member.from("finance_entries").select("*"));
  assert.equal(money.length, 1);
  const [dues] = await rows(as.member.rpc("my_dues", { for_year: 2026 }));
  assert.deepEqual(dues, { due_pesewas: 12000, paid_pesewas: 10000 });
  assert.equal((await rows(as.member.from("site_links").select("name"))).length, 3);
});

test("a member cannot promote themselves or change others", async () => {
  await refused(as.member.from("user_roles").update({ role: "super_admin" }).eq("user_id", ids.member).select(), "self promotion");
  await refused(as.member.from("user_permissions").insert({ user_id: ids.member, permission: "fellowship_finances" }).select(), "self permission");
  await refused(as.member.from("members").update({ status: "away" }).eq("user_id", ids.member).select(), "own status");
  await refused(as.member.from("members").update({ team: "Other" }).eq("user_id", ids.member).select(), "own team");
  await refused(as.member.from("members").update({ phone: "0000000" }).eq("user_id", ids.exec).select(), "someone else's phone");
  await refused(as.member.from("programmes").insert({ title: "x", held_on: "2027-01-01" }).select(), "adding a programme");
});

test("a member replies to their own part only", async () => {
  const [part] = await rows(as.member.from("programme_parts").select("*"));
  assert.ifError((await as.member.rpc("reply_to_part", { part_id: part.id, accept: true })).error);
  const other = (await rows(as.exec.from("programme_parts").select("*"))).find((p) => p.id !== part.id);
  await refused(as.member.rpc("reply_to_part", { part_id: other.id, accept: false }), "another person's part");
  await refused(as.member.from("programme_parts").update({ title: "x" }).eq("id", part.id).select(), "renaming a part");
});

test("a member says they are coming for themselves only", async () => {
  const [p] = await rows(as.member.from("programmes").select("id").eq("title", "Soul Food 1"));
  const me = await rows(as.member.rpc("my_member_id"));
  await rows(as.member.from("rsvps").insert({ programme_id: p.id, member_id: me }).select());
  const other = (await rows(as.exec.from("members").select("id"))).find((m) => m.id !== me);
  await refused(as.member.from("rsvps").insert({ programme_id: p.id, member_id: other.id }).select(), "replying for someone else");
});

test("being an executive does not open the finances", async () => {
  assert.ok((await rows(as.exec.from("members").select("id"))).length >= 8);
  for (const n of ["exec", "admin"]) {
    await refused(as[n].from("finance_entries").select("*"), `${n} reading finances`);
    await refused(as[n].from("finance_entries").insert({ entry_date: "2026-12-20", description: "x", kind: "income", amount_pesewas: 1 }).select(), `${n} adding money`);
    await refused(as[n].from("audit_log").select("*"), `${n} reading the log`);
  }
});

test("finance totals are right, and only for finance officers", async () => {
  const [m] = await rows(as.finance.rpc("finance_month", { month_start: "2026-12-01" }));
  assert.deepEqual(m, { opening: 215000, money_in: 51000, money_out: 32500 });
  assert.equal((await rows(as.finance.rpc("dues_paid", { for_year: 2026 }))).length, 1);
  assert.equal((await rows(as.exec.rpc("dues_paid", { for_year: 2026 }))).length, 0);
  assert.deepEqual(await rows(as.exec.rpc("finance_month", { month_start: "2026-12-01" })), [{ opening: 0, money_in: 0, money_out: 0 }]);
});

test("finance entries can be voided, never edited, deleted or disguised", async () => {
  const f = as.finance.from.bind(as.finance);
  const [e] = await rows(f("finance_entries").insert({ entry_date: "2026-12-20", description: "Test", kind: "expense", amount_pesewas: 500, recorded_by: ids.super }).select());
  assert.equal(e.recorded_by, ids.finance, "recorded under the real person's name");
  await refused(f("finance_entries").update({ amount_pesewas: 1 }).eq("id", e.id).select(), "editing an amount");
  await refused(f("finance_entries").delete().eq("id", e.id).select(), "deleting");
  await refused(f("finance_entries").update({ void_reason: " " }).eq("id", e.id).select(), "voiding with no reason");
  const [v] = await rows(f("finance_entries").update({ void_reason: "Entered twice" }).eq("id", e.id).select());
  assert.ok(v.voided_at);
  assert.equal(v.voided_by, ids.finance);
  await refused(f("finance_entries").update({ void_reason: "again" }).eq("id", e.id).select(), "voiding twice");
});

test("admins give member and executive roles, only super admins go further", async () => {
  await rows(as.admin.from("user_roles").update({ role: "executive" }).eq("user_id", ids.member).select());
  await rows(as.admin.from("user_roles").update({ role: "member" }).eq("user_id", ids.member).select());
  await refused(as.admin.from("user_roles").update({ role: "admin" }).eq("user_id", ids.member).select(), "admin appointing an admin");
  await refused(as.admin.from("user_roles").update({ role: "super_admin" }).eq("user_id", ids.admin).select(), "admin promoting themselves");
  await refused(as.admin.from("user_roles").update({ role: "member" }).eq("user_id", ids.super).select(), "admin demoting a super admin");
  await refused(as.admin.from("user_roles").delete().eq("user_id", ids.super).select(), "admin removing a super admin");
  await refused(as.admin.from("members").update({ status: "declined" }).eq("user_id", ids.super).select(), "admin locking out a super admin");
  await refused(as.admin.from("user_permissions").insert({ user_id: ids.admin, permission: "fellowship_finances" }).select(), "admin granting finance access");
  await refused(as.exec.from("user_roles").update({ role: "member" }).eq("user_id", ids.member).select(), "executive changing roles");
});

test("finance access can be taken away, and ends with the executive role", async () => {
  const count = async () => (await as.finance.from("finance_entries").select("id")).data?.length ?? 0;
  assert.ok((await count()) > 0);
  await rows(as.super.from("user_roles").update({ role: "member" }).eq("user_id", ids.finance).select());
  assert.equal(await count(), 0);
  await rows(as.super.from("user_roles").update({ role: "executive" }).eq("user_id", ids.finance).select());
  assert.ok((await count()) > 0);
});

test("the last super admin cannot be removed", async () => {
  await rows(as.super.from("user_roles").update({ role: "admin" }).eq("user_id", ids.super2).select());
  await refused(as.super.from("user_roles").update({ role: "member" }).eq("user_id", ids.super).select(), "removing the last super admin");
  await refused(as.super.from("members").update({ status: "declined" }).eq("user_id", ids.super).select(), "declining the last super admin");
  await rows(as.super.from("user_roles").update({ role: "super_admin" }).eq("user_id", ids.super2).select());
});

// Signs up a new person through the real login service and its test mailbox.
async function newPerson(email) {
  const c = fresh();
  assert.ifError((await c.auth.signUp({ email, password: "sample-password" })).error);
  const box = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
  let code;
  for (let i = 0; i < 20 && !code; i++) {
    const { messages } = await (await fetch(`${box}/api/v1/search?query=to:${email}`)).json();
    if (messages?.length) {
      const m = await (await fetch(`${box}/api/v1/message/${messages[0].ID}`)).json();
      code = m.Text.match(/\b\d{6}\b/)?.[0];
    }
    if (!code) await new Promise((r) => setTimeout(r, 250));
  }
  assert.ifError((await c.auth.verifyOtp({ email, token: code, type: "email" })).error);
  return c;
}
const form = { first_name: "Esi", last_name: "Boateng", phone: "024 555 0199", birth_day: 11, birth_month: 5, over_18: true, feature_birthday: false };

test("joining: 18 and over, waits for an admin, and keeps imported history", async () => {
  const c = await newPerson(`joiner${Date.now()}@example.com`);
  await refused(c.rpc("request_to_join", { ...form, over_18: false }), "someone under 18");
  await refused(c.rpc("request_to_join", { ...form, birth_day: 31, birth_month: 4 }), "31 April");
  assert.ifError((await c.rpc("request_to_join", form)).error);
  await refused(c.rpc("request_to_join", form), "asking twice");

  assert.equal((await rows(c.from("site_links").select("name"))).length, 2, "no WhatsApp link while waiting");
  await refused(c.from("members").update({ status: "active" }).neq("first_name", "").select(), "approving yourself");
  const [req] = await rows(c.from("members").select("*"));
  await refused(c.rpc("approve_member", { request_id: req.id }), "approving yourself through the function");
  await refused(as.exec.rpc("approve_member", { request_id: req.id }), "an executive approving");

  const old = (await rows(as.admin.from("members").select("*").eq("last_name", "Boateng").is("user_id", null)))[0];
  assert.ifError((await as.admin.rpc("approve_member", { request_id: req.id, existing_id: old.id })).error);
  const [now] = await rows(c.from("members").select("*"));
  assert.equal(now.id, old.id);
  assert.equal(now.joined_on, "2024-03-10");
  assert.equal(now.phone, form.phone);
  assert.equal((await rows(c.from("site_links").select("name"))).length, 3);
});

test("changes are logged with the person who made them", async () => {
  const log = await rows(as.super.from("audit_log").select("*").eq("actor", ids.finance).eq("table_name", "finance_entries"));
  assert.ok(log.length >= 2);
});
