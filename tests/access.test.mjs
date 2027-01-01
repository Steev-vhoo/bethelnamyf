// Acts as each kind of person and checks what the database lets them do.
// These go straight to the database, so they hold whatever the website does.
// Run `npm run db:reset` first: the tests change the sample data.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { runAs } from "../lib/run-as.ts";

const url = process.env.DATABASE_URL ?? "";
if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  throw new Error("These tests change data, so they only run against a local database.");
}
// One connection, so anything left over from the last person would show up.
const pool = new pg.Pool({ connectionString: url, max: 1 });
const ids = { visitor: null };
const as = (name, sql, ...values) => runAs(pool, ids[name], sql, values);
const refused = async (work, what) => {
  let got;
  try { got = await work; } catch (e) {
    // Only a real refusal counts, not a typing mistake in the test.
    assert.ok(["42501", "23514", "23505", "P0002"].includes(e.code), `${what}: ${e.code} ${e.message}`);
    return;
  }
  assert.equal(got.length, 0, `${what} should be refused`);
};

before(async () => {
  for (const { id, email } of (await pool.query("select id, email from auth_users")).rows) ids[email.split("@")[0]] = id;
});
after(() => pool.end());

test("visitors see published programmes and totals, and nothing private", async () => {
  const p = await as("visitor", "select title from programmes");
  assert.ok(p.length >= 4 && !p.some((x) => x.title.includes("planning")));
  for (const t of ["members", "user_roles", "user_permissions", "programme_parts", "rsvps", "attendance", "finance_entries", "dues_rates", "audit_log"])
    await refused(as("visitor", `select * from ${t}`), `visitor reading ${t}`);
  assert.deepEqual((await as("visitor", "select name from site_links order by name")).map((l) => l.name), ["facebook", "tiktok"]);
  const [{ stats }] = await as("visitor", "select public_stats() as stats");
  assert.equal(stats.members, 8);
  for (const b of await as("visitor", "select * from birthdays_this_month()"))
    assert.deepEqual(Object.keys(b).sort(), ["birth_day", "birth_month", "first_name"]);
  await refused(as("visitor", "select * from my_dues(2026)"), "visitor reading dues");
});

test("nobody can reach the sign-in tables through the website, not even a super admin", async () => {
  for (const who of ["visitor", "member", "super"]) {
    for (const t of ["auth_users", "auth_sessions", "auth_accounts", "auth_codes", "auth_attempts", "migrations"])
      await refused(as(who, `select * from ${t}`), `${who} reading ${t}`);
    await refused(as(who, "select claim_first_super_admin($1)", ids.member), `${who} claiming super admin`);
    await refused(as(who, "select within_limit('x', 1, 1)"), `${who} using the limits`);
  }
});

test("each request starts clean on a shared connection", async () => {
  assert.equal((await as("super", "select current_user_id() as u"))[0].u, ids.super);
  assert.equal((await as("visitor", "select current_user_id() as u"))[0].u, null);
  await assert.rejects(as("super", "select 1 / 0"));
  const [now] = await as("member", "select current_user as r, my_role() as role");
  assert.deepEqual(now, { r: "myf_signed_in", role: "member" });
  assert.equal((await pool.query("select current_user as r, current_setting('app.user_id', true) as u")).rows[0].u || null, null);
  await assert.rejects(as("member", "select 1; reset role"), "only one statement at a time");
  await assert.rejects(runAs(pool, "x'; reset role; --", "select 1"), /Bad user id/);
});

test("birthdays need consent", async () => {
  await pool.query("update members set birth_month = extract(month from current_date) where user_id = $1", [ids.member]);
  const set = (v) => as("member", "update members set feature_birthday = $1 where user_id = $2 returning id", v, ids.member);
  const shown = async () => (await as("visitor", "select * from birthdays_this_month()")).some((x) => x.first_name === "Abena");
  assert.equal((await set(false)).length, 1);
  assert.equal(await shown(), false);
  await set(true);
  assert.equal(await shown(), true);
});

test("a member sees only their own record, parts and dues", async () => {
  assert.equal((await as("member", "select * from members")).length, 1);
  assert.equal((await as("member", "select * from programme_parts")).length, 1);
  assert.equal((await as("member", "select * from finance_entries")).length, 1);
  assert.deepEqual(await as("member", "select * from my_dues(2026)"), [{ due_pesewas: 12000, paid_pesewas: 10000 }]);
  assert.equal((await as("member", "select name from site_links")).length, 3);
});

test("a member cannot promote themselves or change others", async () => {
  await refused(as("member", "update user_roles set role = 'super_admin' where user_id = $1 returning *", ids.member), "self promotion");
  await refused(as("member", "insert into user_permissions (user_id, permission) values ($1, 'fellowship_finances') returning *", ids.member), "self permission");
  await refused(as("member", "update members set status = 'away' where user_id = $1 returning *", ids.member), "own status");
  await refused(as("member", "update members set team = 'Other' where user_id = $1 returning *", ids.member), "own team");
  await refused(as("member", "update members set phone = '0000000' where user_id = $1 returning *", ids.exec), "someone else's phone");
  await refused(as("member", "insert into programmes (title, held_on) values ('x', '2027-01-01') returning *"), "adding a programme");
});

test("planning notes are for executives only, even on a published programme", async () => {
  const [p] = await as("exec", "select id from programmes where title = 'Soul Food 1'");
  const add = "insert into programme_plans (programme_id, lead, notes) values ($1, 'Someone', 'Private') returning *";
  await refused(as("member", add, p.id), "a member adding notes");
  assert.equal((await as("exec", add, p.id)).length, 1);
  await refused(as("visitor", "select * from programme_plans"), "visitor reading notes");
  await refused(as("member", "select * from programme_plans"), "member reading notes");
});

test("public pages: executives write them, super admins choose what is listed", async () => {
  const jpeg = Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.alloc(200)]);
  const newOne = "insert into societies (slug, name) values ('test', 'Test Society') returning *";
  await refused(as("member", newOne), "member adding a society");
  await refused(as("admin", newOne), "admin adding a society");
  const [hidden] = await as("super", newOne);
  const [bethel] = await as("exec", "update societies set theme = 'Rooted' where slug = 'bethel' returning *");
  assert.equal(bethel.theme, "Rooted");
  await refused(as("exec", "update societies set listed = true where id = $1 returning *", hidden.id), "executive listing a society");
  await refused(as("member", "update societies set theme = 'x' returning *"), "member editing a page");
  assert.equal((await as("visitor", "select * from societies")).length, 1);

  const addPic = "insert into pictures (society_id, data, alt) values ($1, $2, 'A photo') returning id";
  await refused(as("visitor", addPic, bethel.id, jpeg), "visitor adding a photo");
  await refused(as("member", addPic, bethel.id, jpeg), "member adding a photo");
  await refused(as("exec", addPic, bethel.id, Buffer.from("<svg onload=alert(1)>".repeat(10))), "a file that is not a photo");
  for (const s of [bethel, hidden]) {
    await as("exec", addPic, s.id, jpeg);
    await as("exec", "insert into officers (society_id, name, post) values ($1, 'Someone', 'President')", s.id);
  }
  assert.equal((await as("visitor", "select id from pictures")).length, 1, "photos of a hidden society stay hidden");
  assert.equal((await as("visitor", "select id from officers")).length, 1);
  await refused(as("member", "delete from pictures returning id"), "member removing photos");
  const log = await as("super", "select new_row from audit_log where table_name = 'pictures'");
  assert.equal(log.length, 2);
  assert.ok(!("data" in log[0].new_row), "the log leaves out the picture itself");
});

test("a member replies to their own part only", async () => {
  const [part] = await as("member", "select * from programme_parts");
  await as("member", "select reply_to_part($1, true)", part.id);
  const [other] = await as("exec", "select id from programme_parts where id <> $1", part.id);
  await refused(as("member", "select reply_to_part($1, false)", other.id), "another person's part");
  await refused(as("member", "update programme_parts set title = 'x' where id = $1 returning *", part.id), "renaming a part");
});

test("a member says they are coming for themselves only", async () => {
  const [p] = await as("member", "select id from programmes where title = 'Soul Food 1'");
  const [{ me }] = await as("member", "select my_member_id() as me");
  const reply = "insert into rsvps (programme_id, member_id) values ($1, $2) returning *";
  assert.equal((await as("member", reply, p.id, me)).length, 1);
  const [other] = await as("exec", "select id from members where id <> $1", me);
  await refused(as("member", reply, p.id, other.id), "replying for someone else");
});

const pay = "insert into finance_entries (entry_date, description, kind, amount_pesewas, recorded_by) values ('2026-12-20', 'Test', 'expense', 500, $1) returning *";

test("being an executive does not open the finances", async () => {
  assert.ok((await as("exec", "select id from members")).length >= 8);
  for (const n of ["exec", "admin"]) {
    await refused(as(n, "select * from finance_entries"), `${n} reading finances`);
    await refused(as(n, pay, ids[n]), `${n} adding money`);
    await refused(as(n, "select * from audit_log"), `${n} reading the log`);
  }
});

test("finance totals are right, and only for finance officers", async () => {
  const month = "select * from finance_month('2026-12-01')";
  assert.deepEqual(await as("finance", month), [{ opening: 215000, money_in: 51000, money_out: 32500 }]);
  assert.deepEqual(await as("exec", month), [{ opening: 0, money_in: 0, money_out: 0 }]);
  assert.equal((await as("finance", "select * from dues_paid(2026)")).length, 1);
  assert.equal((await as("exec", "select * from dues_paid(2026)")).length, 0);
});

test("finance entries can be voided, never edited, deleted or disguised", async () => {
  const [e] = await as("finance", pay, ids.super);
  assert.equal(e.recorded_by, ids.finance, "recorded under the real person's name");
  const undo = "update finance_entries set void_reason = $2 where id = $1 returning *";
  await refused(as("finance", "update finance_entries set amount_pesewas = 1 where id = $1 returning *", e.id), "editing an amount");
  await refused(as("finance", "delete from finance_entries where id = $1 returning *", e.id), "deleting");
  await refused(as("finance", undo, e.id, " "), "voiding with no reason");
  const [v] = await as("finance", undo, e.id, "Entered twice");
  assert.ok(v.voided_at);
  assert.equal(v.voided_by, ids.finance);
  await refused(as("finance", undo, e.id, "again"), "voiding twice");
});

const setRole = (by, who, role) => as(by, "update user_roles set role = $2 where user_id = $1 returning *", ids[who], role);

test("admins give member and executive roles, only super admins go further", async () => {
  assert.equal((await setRole("admin", "member", "executive")).length, 1);
  assert.equal((await setRole("admin", "member", "member")).length, 1);
  await refused(setRole("admin", "member", "admin"), "admin appointing an admin");
  await refused(setRole("admin", "admin", "super_admin"), "admin promoting themselves");
  await refused(setRole("admin", "super", "member"), "admin demoting a super admin");
  await refused(as("admin", "delete from user_roles where user_id = $1 returning *", ids.super), "admin removing a super admin");
  await refused(as("admin", "update members set status = 'declined' where user_id = $1 returning *", ids.super), "admin locking out a super admin");
  await refused(as("admin", "insert into user_permissions (user_id, permission) values ($1, 'fellowship_finances') returning *", ids.admin), "admin granting finance access");
  await refused(setRole("exec", "member", "member"), "executive changing roles");
});

test("finance access can be taken away, and ends with the executive role", async () => {
  const count = async () => (await as("finance", "select id from finance_entries")).length;
  assert.ok((await count()) > 0);
  await setRole("super", "finance", "member");
  assert.equal(await count(), 0);
  await setRole("super", "finance", "executive");
  assert.ok((await count()) > 0);
});

test("the last super admin cannot be removed", async () => {
  await setRole("super", "super2", "admin");
  await refused(setRole("super", "super", "member"), "removing the last super admin");
  await refused(as("super", "update members set status = 'declined' where user_id = $1 returning *", ids.super), "declining the last super admin");
  assert.equal((await setRole("super", "super2", "super_admin")).length, 1);
});

const ask = (who, o = {}) => {
  const f = { day: 11, month: 5, adult: true, ...o };
  return as(who, "select request_to_join('Esi', 'Boateng', '024 555 0199', $1, $2, $3, false)", f.day, f.month, f.adult);
};
async function newLogin(name) {
  const { rows } = await pool.query(`insert into auth_users (name, email, "emailVerified") values ('', $1, true) returning id`, [`${name}${Date.now()}@example.com`]);
  ids[name] = rows[0].id;
}

test("joining: 18 and over, waits for an admin, and keeps imported history", async () => {
  await newLogin("joiner");
  await refused(ask("joiner", { adult: false }), "someone under 18");
  await refused(ask("joiner", { day: 31, month: 4 }), "31 April");
  await ask("joiner");
  await refused(ask("joiner"), "asking twice");
  assert.equal((await as("joiner", "select name from site_links")).length, 2, "no WhatsApp link while waiting");
  await refused(as("joiner", "update members set status = 'active' returning *"), "approving yourself");
  const [req] = await as("joiner", "select * from members");
  const approve = (who, existing) => as(who, "select approve_member($1, $2)", req.id, existing);
  await refused(approve("joiner", null), "approving yourself through the function");
  await refused(approve("exec", null), "an executive approving");

  const [old] = await as("admin", "select * from members where last_name = 'Boateng' and user_id is null");
  await approve("admin", old.id);
  const [now] = await as("joiner", "select * from members");
  assert.equal(now.id, old.id);
  assert.equal(now.joined_on, "2024-03-10");
  assert.equal(now.phone, "024 555 0199");
  assert.equal((await as("joiner", "select name from site_links")).length, 3);
});

test("the first super admin can be claimed only while there is none", async () => {
  await newLogin("founder");
  await ask("founder");
  const claim = async () => (await pool.query("select claim_first_super_admin($1) as ok", [ids.founder])).rows[0].ok;
  assert.equal(await claim(), false, "there already is one");
  // Pretend the fellowship is brand new, then put everything back.
  await pool.query("begin; alter table user_roles disable trigger user; delete from user_roles");
  try {
    assert.equal(await claim(), true);
    const { rows } = await pool.query("select role from user_roles where user_id = $1", [ids.founder]);
    assert.equal(rows[0].role, "super_admin");
    assert.equal(await claim(), false, "only once");
  } finally { await pool.query("rollback"); }
});

test("changes are logged with the person who made them", async () => {
  const log = await as("super", "select * from audit_log where actor = $1 and table_name = 'finance_entries'", ids.finance);
  assert.ok(log.length >= 2);
});
