// Shop and challenges, checked straight against the database like access.test.mjs.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { runAs } from "../lib/run-as.ts";

const url = process.env.DATABASE_URL ?? "";
if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Local database only.");
const pool = new pg.Pool({ connectionString: url, max: 6 });
const ids = { visitor: null }, opt = {};
const as = (name, sql, ...values) => runAs(pool, ids[name], sql, values);
const refused = async (work, what, code) => {
  let got;
  try { got = await work; } catch (e) {
    assert.ok(code ? e.code === code : ["42501", "23514", "23505", "P0002"].includes(e.code), `${what}: ${e.code} ${e.message}`);
    return;
  }
  assert.ok(!code && got.length === 0, `${what} should be refused`);
};
const order = async (who, lines, total, o = {}) => {
  const id = o.id ?? randomUUID();
  await as(who, "select place_order($1, $2, $3, $4, $5::jsonb, $6)", id, "Adwoa Test", o.phone ?? "0245550" + Math.floor(Math.random() * 1e6), o.pay ?? "pickup",
    JSON.stringify(Object.entries(lines).map(([k, quantity]) => ({ option: opt[k], quantity }))), total);
  return id;
};
const left = async (k) => (await pool.query("select stock from product_options where id = $1", [opt[k]])).rows[0].stock;
const see = async (id) => (await as("visitor", "select * from see_order($1)", id))[0];
const move = (who, id, step) => as(who, "select move_order($1, $2)", id, step);

before(async () => {
  for (const { id, email } of (await pool.query("select id, email from auth_users")).rows) ids[email.split("@")[0]] = id;
  for (const r of (await pool.query("select o.id, p.name, o.label from product_options o join products p on p.id = o.product_id")).rows) opt[`${r.name} ${r.label}`.trim()] = r.id;
});
after(() => pool.end());

test("anyone can order, at the price shown, and gets a link without their details", async () => {
  assert.ok(!(await as("visitor", "select name from products")).some((p) => p.name === "Tote bag"), "unlisted stays hidden");
  const had = await left("MYF cap");
  const id = await order("visitor", { "MYF T-shirt M": 1, "MYF cap": 2 }, 17000);
  assert.equal(await left("MYF cap"), had - 2);
  const o = await see(id);
  assert.equal(o.total_pesewas, 17000);
  assert.ok(!JSON.stringify(o).includes("Adwoa"));
  await order("visitor", { "MYF T-shirt M": 1, "MYF cap": 2 }, 17000, { id });
  assert.equal(await left("MYF cap"), had - 2, "sent twice is one order");
});

test("bad orders change nothing", async () => {
  const had = await left("MYF cap");
  await refused(order("visitor", { "MYF cap": 1 }, 100), "an old price", "MYF02");
  await refused(order("visitor", { "MYF cap": 1, "MYF T-shirt XL": 1 }, 12500), "sold out", "MYF01");
  await refused(order("visitor", { "Tote bag": 1 }, 3500), "unlisted", "MYF01");
  await refused(order("visitor", { "MYF cap": 0 }, 0), "none");
  await refused(order("visitor", { "MYF cap": -1 }, -4500), "less than none");
  await refused(order("visitor", {}, 0), "an empty basket");
  assert.equal(await left("MYF cap"), had);
  for (let i = 0; i < 5; i++) await order("visitor", { "MYF cap": 1 }, 4500, { phone: "0200000001" });
  await refused(order("visitor", { "MYF cap": 1 }, 4500, { phone: "0200000001" }), "a sixth unpaid order", "MYF04");
  await pool.query("update product_options set stock = $1 where id = $2", [had, opt["MYF cap"]]);
});

test("two people cannot both buy the last one", async () => {
  const tries = await Promise.allSettled([1, 2, 3, 4].map(() => order("visitor", { "MYF T-shirt L": 1 }, 8000)));
  assert.equal(tries.filter((t) => t.status === "fulfilled").length, 1);
  assert.equal(await left("MYF T-shirt L"), 0);
});

test("orders are private to the shop manager and the member who made them", async () => {
  const mine = await order("member", { "MYF cap": 1 }, 4500);
  await refused(as("visitor", "select * from orders"), "visitor reading orders");
  assert.deepEqual((await as("member", "select id from orders")).map((o) => o.id), [mine]);
  assert.equal((await as("member", "select * from order_items")).length, 1);
  assert.equal((await as("admin", "select * from orders")).length, 0, "an admin without the permission");
  assert.ok((await as("exec", "select * from orders")).length > 1);
  await refused(as("member", "update orders set paid_at = now() returning *"), "paying yourself");
  await refused(move("admin", mine, "paid"), "an admin without the permission");
  await refused(move("member", mine, "paid"), "a member marking paid");
  for (const who of ["member", "admin"]) await refused(as(who, "update products set price_pesewas = 1 returning id"), `${who} changing prices`);
});

test("an order is paid before it is collected, and cancelling puts the stock back", async () => {
  const had = await left("MYF cap");
  const id = await order("visitor", { "MYF cap": 3 }, 13500, { pay: "momo" });
  await refused(move("exec", id, "collected"), "collecting before paying");
  await as("visitor", "select say_paid($1, 'MP123456')", id);
  assert.equal((await see(id)).paid, false, "saying so is not enough");
  await move("exec", id, "paid");
  await refused(as("visitor", "select say_paid($1, 'MP999999')", id), "changing the reference afterwards");
  await move("exec", id, "ready"); await move("exec", id, "collected");
  await refused(move("exec", id, "cancelled"), "cancelling a collected order");
  const two = await order("visitor", { "MYF cap": 2 }, 9000);
  await move("exec", two, "cancelled");
  await refused(move("exec", two, "cancelled"), "cancelling twice");
  assert.equal(await left("MYF cap"), had - 3);
});

test("old unpaid orders lapse, but not paid ones or ones that say they paid", async () => {
  const had = await left("MYF cap");
  const [old, sent, paid] = [await order("visitor", { "MYF cap": 1 }, 4500), await order("visitor", { "MYF cap": 1 }, 4500, { pay: "momo" }), await order("visitor", { "MYF cap": 1 }, 4500)];
  await as("visitor", "select say_paid($1, 'MP5555')", sent); await move("exec", paid, "paid");
  await pool.query("update orders set created_at = now() - interval '15 days' where id = any($1)", [[old, sent, paid]]);
  await as("visitor", "select release_old_orders()"); await as("visitor", "select release_old_orders()");
  assert.deepEqual([(await see(old)).status, (await see(sent)).status, (await see(paid)).status], ["cancelled", "new", "new"]);
  assert.equal(await left("MYF cap"), had - 2);
});

test("shop money needs its own permission, and adds up", async () => {
  const month = new Date().toISOString().slice(0, 8) + "01";
  const sums = async (who = "finance") => (await as(who, "select * from shop_month($1)", month))[0];
  const was = await sums();
  const id = await order("visitor", { "MYF cap": 1 }, 4500);
  assert.deepEqual(await sums(), was, "unpaid is not a sale");
  await move("exec", id, "paid"); assert.equal((await sums()).sales, was.sales + 4500);
  await move("exec", id, "cancelled"); assert.equal((await sums()).refunds, was.refunds + 4500);
  for (const who of ["exec", "admin", "member"]) {
    assert.equal((await sums(who)).sales, 0, `${who} sees no totals`);
    await refused(as(who, "insert into shop_costs (entry_date, description, kind, amount_pesewas) values (current_date, 'x', 'cost', 1) returning id"), `${who} adding a cost`);
  }
  const [c] = await as("finance", "insert into shop_costs (entry_date, description, kind, amount_pesewas) values (current_date, 'Printing', 'cost', 1000) returning id");
  assert.equal((await sums()).costs, was.costs + 1000);
  await refused(as("finance", "delete from shop_costs"), "deleting a cost");
  await as("finance", "update shop_costs set void_reason = 'Twice' where id = $1", c.id);
  assert.equal((await sums()).costs, was.costs);
});

test("only a super admin changes where mobile money goes", async () => {
  for (const who of ["visitor", "member", "exec", "admin"]) await refused(as(who, "update shop_settings set momo_number = '020 000 0000' returning open"), who);
  assert.equal((await as("super", "update shop_settings set hold_days = 14 returning open")).length, 1);
});

const LEARNED = "God is patient with us, so I can be patient too.";
const review = (who, step, writer, ok, note) => as(who, "select review_learning(l.step_id, l.member_id, $3, md5(l.body), $4) from challenge_learnings l where l.step_id = $1 and l.member_id = (select id from members where user_id = $2)", step, ids[writer], ok, note ?? null);
const enter = (who, kind, team) => as(who, "select enter_challenge((select id from challenges where kind = $1 limit 1), $2)", kind, team);
const teamPoints = async (t) => (await as("visitor", "select * from team_table(date_trunc('month', current_date)::date)")).find((x) => x.team === t).points;
const steps = async (kind) => (await as("member", "select s.* from challenge_steps s join challenges c on c.id = s.challenge_id where c.kind = $1 order by position", kind));
const mine = async () => Number((await as("member", "select my_points(date_trunc('month', current_date)::date) as p"))[0].p);

test("readings open day by day and count once", async () => {
  const s = await steps("reading"), had = await mine();
  await refused(as("visitor", "select do_step($1, null, $2)", s[0].id, LEARNED), "a visitor");
  await refused(as("member", "select do_step($1, null, $2)", s[4].id, LEARNED), "tomorrow's reading");
  await refused(as("member", "select do_step($1, null, $2)", s[3].id, LEARNED), "before choosing alone or team");
  await enter("member", "reading", false);
  await as("member", "select do_step($1, null, $2)", s[3].id, LEARNED); await as("member", "select do_step($1, null, $2)", s[3].id, LEARNED);
  assert.equal(await mine(), had, "no points before it is approved");
  await review("exec", s[3].id, "member", true);
  assert.equal(await mine(), had + 5);
  await refused(as("exec", "delete from challenge_steps where id = $1 returning id", s[3].id), "removing a reading somebody did", "23503");
});

test("quiz answers stay hidden until answered, and cannot be changed", async () => {
  const [q, q2] = await steps("quiz"), had = await mine();
  assert.equal((await as("member", "select * from challenge_answers")).length, 0);
  await refused(as("visitor", "select * from challenge_answers"), "a visitor reading answers");
  await enter("member", "quiz", false);
  await refused(as("member", "select do_step($1, 9)", q.id), "a choice that isn't there");
  await as("member", "select do_step($1, 1)", q.id); await as("member", "select do_step($1, 2)", q.id);
  assert.equal(await mine(), had, "the first answer stands");
  assert.deepEqual((await as("member", "select * from my_marks()")).find((m) => m.step_id === q.id), { step_id: q.id, choice: 1, correct: 2 });
  await as("member", "select do_step($1, 1)", q2.id);
  assert.equal(await mine(), had + 5);
  await refused(as("member", "select * from challenge_marks"), "reading everyone's marks");
  await refused(as("member", "update challenges set published = false returning id"), "a member changing a challenge");
});

test("the team table shows teams, never people", async () => {
  const t = await as("visitor", "select * from team_table(date_trunc('month', current_date)::date)");
  assert.deepEqual(t.map((x) => x.team).sort(), ["Asbury", "Wesley"]);
  assert.deepEqual(Object.keys(t[0]), ["team", "points"]);
  await refused(as("member", "select * from points_in(current_date)"), "a member reading everyone's points");
});

test("a team shares one set of answers, and its points go to the team", async () => {
  const [q, q2] = await steps("quiz"), had = await teamPoints("Wesley"), own = async () => Number((await as("super", "select my_points(date_trunc('month', current_date)::date) as p"))[0].p);
  const was = await own();
  await refused(enter("visitor", "quiz", true), "a visitor");
  await enter("super", "quiz", true); await enter("super2", "quiz", true);
  await as("super", "select do_step($1, 2)", q.id);
  await as("super2", "select do_step($1, 1)", q.id); // Too late: the team has answered.
  assert.deepEqual((await as("super2", "select * from my_marks()")).map((m) => [m.step_id, m.choice]), [[q.id, 2]], "teammates see it");
  assert.equal(await teamPoints("Wesley"), had + 20);
  assert.equal(await own(), was, "it is not anybody's own point");
  await as("super2", "select do_step($1, 2)", q2.id);
  assert.equal(await teamPoints("Wesley"), had + 20, "a wrong answer earns nothing");
  assert.ok(!(await as("admin", "select * from my_marks()")).some((m) => m.step_id === q.id), "another team does not see it");
});

test("nobody sees the team's answers and then scores alone", async () => {
  assert.equal((await as("exec", "select * from my_marks()")).length, 0, "nothing shows before choosing");
  await enter("super", "quiz", false); // Ignored: they chose the team.
  const [, , q3] = await steps("quiz"), mark = () => as("super", "select * from my_marks()");
  await as("super", "select do_step($1, 3)", q3.id);
  assert.equal((await pool.query("select 1 from challenge_marks m join members p on p.id = m.member_id where p.user_id = $1", [ids.super])).rowCount, 0);
  assert.ok((await mark()).length === 3);
  await refused(as("member", "select * from challenge_team_marks"), "reading every team's answers");
  await refused(as("member", "insert into challenge_entries select id, my_member_id(), true from challenges"), "writing a choice directly");
});

test("a team is needed to play as one, and the way in is fixed once people start", async () => {
  await pool.query("update members set team = null where user_id = $1", [ids.finance]);
  await refused(enter("finance", "quiz", true), "no team", "MYF05");
  await enter("finance", "quiz", false);
  await pool.query("update members set team = 'Asbury' where user_id = $1", [ids.finance]);
  await refused(as("exec", "update challenges set mode = 'team' where kind = 'quiz' returning id"), "changing it midway", "MYF06");
  const [c] = await as("exec", "insert into challenges (title, kind, starts_on, mode, published) values ('Teams only', 'reading', current_date, 'team', true) returning id");
  const [s] = await as("exec", "insert into challenge_steps (challenge_id, position, title) values ($1, 1, 'Ruth 1') returning id", c.id);
  const had = await teamPoints("Asbury");
  await as("admin", "select do_step($1, null, $2)", s.id, LEARNED); await as("member", "select do_step($1, null, $2)", s.id, LEARNED);
  assert.equal((await pool.query("select 1 from challenge_learnings where step_id = $1", [s.id])).rowCount, 2, "each teammate writes their own");
  assert.equal(await teamPoints("Asbury"), had, "nothing before a review");
  await review("exec", s.id, "admin", true); await review("exec", s.id, "member", true);
  assert.equal(await teamPoints("Asbury"), had + 20, "once for the team");
});

test("a reading counts only with what was learned, which only its writer and executives read", async () => {
  const day = (await steps("reading")).find((x) => x.title === "Mark 3").id, go = (words) => as("member", "select do_step($1, null, $2)", day, words);
  for (const [w, why] of [[null, "nothing"], [" \n ".repeat(20), "only spaces"], ["Good", "one word"], ["a".repeat(2001), "far too long"]]) await refused(go(w), why, "MYF07");
  assert.equal((await as("member", "select * from my_marks() where step_id = $1", day)).length, 0, "the day is not counted");
  await go(LEARNED); await go(`${LEARNED} Again.`);
  const read = (who) => as(who, "select body from challenge_learnings where step_id = $1", day);
  assert.deepEqual(await read("member"), [{ body: `${LEARNED} Again.` }], "it can be changed");
  assert.equal((await read("exec")).length, 1);
  await pool.query("insert into challenge_learnings values ($1, (select id from members where user_id = $2), $3)", [day, ids.exec, LEARNED]);
  assert.equal((await read("member")).length, 1, "another person's stays hidden");
  await refused(as("visitor", "select * from challenge_learnings"), "a visitor");
  await refused(as("exec", "update challenge_learnings set body = body || ' and more' returning step_id"), "changing somebody's words");
});

test("an executive or admin reviews each lesson, but never their own", async () => {
  const day = (await steps("reading")).find((x) => x.title === "Mark 3").id, had = await mine();
  const now = async () => (await as("member", "select status, note from challenge_learnings where step_id = $1", day))[0];
  await refused(as("member", "select review_learning($1, my_member_id(), true, md5('x'))", day), "a member approving", "42501");
  await refused(review("exec", day, "exec", true), "their own", "MYF08");
  await refused(review("exec", day, "member", false, "  "), "sending back with no reason", "23514");
  await refused(as("exec", "select review_learning($1, (select id from members where user_id = $2), true, 'old words')", day, ids.member), "words changed since", "P0002");
  await review("admin", day, "member", false, "What will you do differently?");
  assert.deepEqual(await now(), { status: "again", note: "What will you do differently?" });
  assert.equal(await mine(), had);
  await as("member", "select do_step($1, null, $2)", day, `${LEARNED} I will wait before I answer.`);
  assert.equal((await now()).status, "waiting");
  await review("exec", day, "member", true);
  assert.equal(await mine(), had + 5);
  await as("member", "select do_step($1, null, $2)", day, "Different words after it was approved.");
  assert.equal((await as("member", "select body from challenge_learnings where step_id = $1", day))[0].body, `${LEARNED} I will wait before I answer.`, "approved words stay");
});

const add = (who, id, o = {}) => as(who, "select save_listing($1, $2, $3, $4, $5, $6, $7, $8, $9)", id, o.kind ?? "item", o.name ?? "Shito", o.about ?? "Hot and homemade", o.price ?? null, null, o.phone ?? "024 555 0111", o.photo ?? null, o.noPhoto ?? false);
const check = (who, id, seen, ok, why = "") => as(who, "select review_listing($1, $2, $3, $4)", id, seen, ok, why);
const shown = async () => (await as("visitor", "select * from shop_listings()")).map((l) => l.id);
const JPG = Buffer.concat([Buffer.from("ffd8ff", "hex"), Buffer.alloc(200)]);

test("a listing is public only once an executive has checked that version", async () => {
  const id = randomUUID();
  await refused(add("visitor", id), "a visitor adding", "42501");
  await add("member", id, { photo: JPG });
  assert.ok(!(await shown()).includes(id), "waiting is private");
  await refused(as("visitor", "select * from listings"), "a visitor reading the table");
  await refused(check("member", id, 1, true), "a member approving", "42501");
  await add("member", id, { name: "Shito, large" });
  await refused(check("exec", id, 1, true), "approving an old version", "P0002");
  await check("exec", id, 2, true);
  const [l] = (await as("visitor", "select * from shop_listings()")).filter((x) => x.id === id);
  assert.deepEqual([l.name, l.kind, "member_id" in l], ["Shito, large", "item", false]);
  assert.ok(l.picture_id && l.seller, "picture kept, seller named");
  await add("member", id);
  assert.ok(!(await shown()).includes(id), "a change is checked again");
  await refused(check("exec", id, 3, false), "sending back without a reason", "23514");
  await check("exec", id, 3, false, "Add the size");
  await refused(check("exec", id, 3, true), "approving what was sent back", "P0002");
});

test("members change only their own listings, and can take them off", async () => {
  const id = randomUUID();
  await add("member", id, { photo: JPG });
  await refused(add("exec", id), "changing another member's", "42501");
  await refused(as("exec", "select pause_listing($1, true)", id), "pausing another member's", "P0002");
  await refused(as("member", "update listings set status = 'shown' where id = $1 returning id", id), "approving through the table");
  await check("exec", id, 1, true);
  await as("member", "select pause_listing($1, true)", id);
  assert.ok(!(await shown()).includes(id));
  await as("member", "select pause_listing($1, false)", id);
  assert.ok((await shown()).includes(id));
  await pool.query("update members set status = 'declined' where user_id = $1", [ids.member]);
  assert.ok(!(await shown()).includes(id), "goes when the member leaves");
  await pool.query("update members set status = 'active' where user_id = $1", [ids.member]);
  const pic = async () => (await pool.query("select p.id from pictures p where p.id in (select picture_id from listings where id = $1) or p.id = $2", [id, seen])).rows.length;
  const seen = (await pool.query("select picture_id from listings where id = $1", [id])).rows[0].picture_id;
  assert.equal(await pic(), 1);
  assert.equal((await as("member", "delete from listings where id = $1 returning id", id)).length, 1);
  assert.equal(await pic(), 0, "its picture goes too");
});

test("executives do not check their own, and there is a limit", async () => {
  const own = randomUUID();
  await add("exec", own, { kind: "service" });
  await refused(check("exec", own, 1, true), "approving your own", "MYF10");
  await check("admin", own, 1, true);
  for (const bad of [{ kind: "loan" }, { phone: "call me" }, { about: " " }]) await refused(add("exec", randomUUID(), bad), JSON.stringify(bad), "23514");
  for (let i = 0; i < 9; i++) await add("exec", randomUUID());
  await refused(add("exec", randomUUID()), "an eleventh", "MYF09");
  await pool.query("delete from listings");
});

test("executives add and change listings for members", async () => {
  const mid = async (who) => (await pool.query("select id from members where user_id = $1", [ids[who]])).rows[0].id;
  const [member, exec] = [await mid("member"), await mid("exec")];
  const put = (who, id, owner, seen, name = "Salon", kind = "business") => as(who, "select office_save_listing($1, $2, $3, $4, $5, 'Braids', null, null, '024 555 0111', null, false)", id, owner, seen, kind, name);
  const id = randomUUID(), own = randomUUID();
  for (const who of ["visitor", "member"]) await refused(put(who, id, member, null), who, "42501");
  await refused(put("exec", id, randomUUID(), null), "no such member", "P0002");
  await put("exec", id, member, null);
  assert.ok((await shown()).includes(id), "shown at once");
  await add("member", id, { name: "Salon by me" });
  await refused(put("exec", id, null, 1), "writing over the member's newer words", "P0002");
  await put("exec", id, null, 2, "Hair salon", "service");
  assert.deepEqual((await as("visitor", "select * from shop_listings()")).filter((l) => l.id === id).map((l) => [l.name, l.kind]), [["Hair salon", "service"]]);
  await put("exec", own, exec, null);
  assert.ok(!(await shown()).includes(own), "their own still waits");
  await check("admin", own, 1, true);
  await put("exec", own, null, 1, "Changed");
  assert.ok(!(await shown()).includes(own), "and waits again after a change");
  await pool.query("delete from listings");
});

test("sales in person: recorded once, counted in the month, off the stock, and voidable", async () => {
  const day = (await pool.query("select current_date::text as d")).rows[0].d, month = day.slice(0, 7) + "-01";
  const put = (who, id, lines, collected = null, on = day) => as(who, "select record_sales($1, $2, 'day', null, $3, $4::jsonb)", id, on, collected, JSON.stringify(Object.entries(lines).map(([k, quantity]) => ({ option: opt[k], quantity }))));
  const month_ = async () => (await as("finance", "select * from shop_month($1)", month))[0];
  const sum = async () => Number((await month_()).sales);
  const had = await left("MYF cap"), before = await sum(), a = randomUUID(), b = randomUUID();
  for (const who of ["visitor", "member", "admin"]) await refused(put(who, a, { "MYF cap": 1 }), who, "42501");
  await put("exec", a, { "MYF cap": 2 });
  await put("exec", a, { "MYF cap": 2 });
  assert.equal(await sum(), before + 9000, "from the prices, once");
  assert.equal(await left("MYF cap"), had - 2);
  await put("finance", b, { Notebook: 3 }, 7000);
  assert.equal(await sum(), before + 16000, "the money counted wins");
  assert.equal(await left("Notebook"), 0, "stock never goes below none");
  assert.equal(Number((await as("finance", "select * from shop_sellers($1)", month)).find((x) => x.name === "Notebook").sold), 3);
  assert.equal((await as("member", "select id from shop_sales")).length, 0, "private");
  await refused(as("exec", "update shop_sales set amount_pesewas = 1 where id = $1 returning id", a), "editing");
  await refused(as("exec", "select void_sales($1, 'x')", b), "a manager voiding another's", "P0002");
  await as("finance", "select void_sales($1, 'Twice')", a);
  await refused(as("finance", "select void_sales($1, 'Twice')", a), "voiding twice", "P0002");
  assert.equal(await left("MYF cap"), had, "stock goes back");
  await as("finance", "select void_sales($1, 'Test')", b);
  assert.equal(await left("Notebook"), 0, "only what was taken goes back");
  assert.equal(await sum(), before);
  await refused(put("exec", randomUUID(), {}), "nothing sold", "23502");
  await refused(put("exec", randomUUID(), {}, 100, "2999-01-01"), "the future", "23514");
  const end = (m) => Number(m.opening) + Number(m.sales) - Number(m.refunds) - Number(m.costs) - Number(m.transfers) + Number(m.other), was = end(await month_());
  await as("finance", "insert into shop_costs (entry_date, description, kind, amount_pesewas) values (current_date, 'In the box', 'income', 5000) returning id");
  assert.equal(end(await month_()), was + 5000, "other money in adds to the balance");
});
