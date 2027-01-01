"use server";

import { randomUUID } from "node:crypto";
import { APIError } from "better-auth/api";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { auth, canReturn, claimFirstSuperAdmin, googleSignIn, setPassword, signOutEverywhere, withinLimit } from "@/lib/auth";
import { rows } from "@/lib/db";
import { readBank } from "@/lib/bank";
import { readCalendar } from "@/lib/calendar";
import { isId, toPesewas, today } from "@/lib/format";
import { tellReviewers, tellWriter } from "@/lib/lesson-mail";
import { tellAboutListing } from "@/lib/listing-mail";
import { mailProblem, mailReady, sendCode } from "@/lib/mail";
import { MESSAGES, finish, settle, type DbError } from "@/lib/messages";
import { getMe, requireExecutive, requireUser } from "@/lib/session";
import type { Answered } from "@/lib/types";

// Anyone can call these directly, not just through our forms. Every one checks
// who is asking, and the database checks again.

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (f: FormData, k: string) => text(f, k) || null;
const num = (f: FormData, k: string) => (/^\d{1,9}$/.test(text(f, k)) ? Number(text(f, k)) : null);
const on = (f: FormData, k: string) => f.get(k) === "on";
function id(f: FormData, k = "id") {
  const v = text(f, k);
  if (!isId(v)) throw new Error("Bad id");
  return v;
}

/** Waits for a change and says what went wrong, if anything. */
async function attempt(work: Promise<unknown>): Promise<DbError> {
  try {
    await work;
    return null;
  } catch (error) {
    return error as { code?: string; message: string };
  }
}
/** The same, for a change that must reach a record the person may change. */
const change = (work: Promise<unknown[]>, code = "P0002") =>
  attempt(work.then((r) => { if (!r.length) throw Object.assign(new Error("Nothing changed"), { code }); }));

// Accounts ---------------------------------------------------------------

const emailOf = (f: FormData) => text(f, "email").toLowerCase();
const from = async () => (await headers()).get("x-real-ip") ?? "local";

export async function signIn(f: FormData) {
  const email = emailOf(f);
  if (!(await withinLimit(`password:${email}`, 10, 600)) || !(await withinLimit(`password-from:${await from()}`, 100, 600))) finish("/sign-in", "slow");
  let user;
  try {
    ({ user } = await auth.api.signInEmail({ body: { email, password: String(f.get("password") ?? "") }, headers: await headers() }));
  } catch (error) {
    if (error instanceof APIError) finish("/sign-in", "login");
    throw error;
  }
  await claimFirstSuperAdmin(user.id, user.email);
  redirect("/member");
}

export async function signInWithGoogle() {
  if (!googleSignIn) finish("/sign-in", "wrong");
  const { url } = await auth.api.signInSocial({ body: { provider: "google", callbackURL: "/member", errorCallbackURL: "/sign-in?m=wrong" }, headers: await headers() });
  if (!url) finish("/sign-in", "wrong");
  redirect(url);
}

// Joining and a forgotten password both start by proving the email address.
// The page says the same thing whether or not that address has an account.
const startOf = (f: FormData) => (f.get("for") === "password" ? "/forgot" : "/join");

export async function emailCode(f: FormData) {
  const start = startOf(f);
  const email = emailOf(f);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) finish(start, "check");
  if (!mailReady) finish(start, "noemail");
  if (!(await withinLimit(`code:${email}`, 5, 3600)) || !(await withinLimit(`code-from:${await from()}`, 60, 3600))) finish(start, "slow");
  const code = await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
  try {
    await sendCode(email, code);
  } catch (error) {
    console.error("Could not send a code:", error instanceof Error ? error.message : error);
    finish(start, mailProblem(error));
  }
  finish(`${start}?email=${encodeURIComponent(email)}`, "sent");
}

export async function confirmCode(f: FormData) {
  const start = startOf(f);
  const email = emailOf(f);
  let user;
  try {
    ({ user } = await auth.api.signInEmailOTP({ body: { email, otp: text(f, "code") }, headers: await headers() }));
  } catch (error) {
    if (error instanceof APIError) finish(`${start}?email=${encodeURIComponent(email)}`, "code");
    throw error;
  }
  await claimFirstSuperAdmin(user.id, user.email);
  redirect(start === "/forgot" ? "/new-password" : "/join");
}

const goodPassword = (p: string) => p.length >= 8 && p.length <= 128;

export async function newPassword(f: FormData) {
  const me = await requireUser();
  // A phone left signed in must not be enough to take over the account.
  if (Date.now() - me.since.getTime() > 15 * 60_000) finish("/forgot", "recent");
  const password = String(f.get("password") ?? "");
  if (!goodPassword(password)) finish("/new-password", "weak");
  await setPassword(me.userId, password);
  await signOutEverywhere(me.userId);
  await auth.api.signInEmail({ body: { email: me.email, password }, headers: await headers() });
  finish("/member", "password");
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

// Members ----------------------------------------------------------------

export async function requestToJoin(f: FormData) {
  const me = await requireUser();
  if (!on(f, "over_18")) finish("/join", "adult");
  const birth_day = num(f, "birth_day");
  const birth_month = num(f, "birth_month");
  if (!birth_day || !birth_month) finish("/join", "check");
  if (!(await canReturn(me.userId))) {
    const password = String(f.get("password") ?? "");
    if (!goodPassword(password)) finish("/join", "weak");
    await setPassword(me.userId, password);
  }
  const error = await attempt(rows`select request_to_join(${text(f, "first_name")}, ${text(f, "last_name")}, ${text(f, "phone")},
    ${birth_day}, ${birth_month}, true, ${on(f, "feature_birthday")})`);
  if (error) settle("/join", error);
  await claimFirstSuperAdmin(me.userId, me.email);
  redirect("/member");
}

const details = (f: FormData) => ({
  first_name: text(f, "first_name"),
  last_name: text(f, "last_name"),
  phone: orNull(f, "phone"),
  birth_day: num(f, "birth_day"),
  birth_month: num(f, "birth_month"),
  feature_birthday: on(f, "feature_birthday"),
  photo_consent: on(f, "photo_consent"),
});

export async function saveMyProfile(f: FormData) {
  const me = await requireUser();
  const d = details(f);
  const error = await change(rows`update members set first_name = ${d.first_name}, last_name = ${d.last_name}, phone = ${d.phone},
    birth_day = ${d.birth_day}, birth_month = ${d.birth_month}, feature_birthday = ${d.feature_birthday}, photo_consent = ${d.photo_consent}, lesson_emails = ${on(f, "lesson_emails")}, listing_emails = ${on(f, "listing_emails")}
    where user_id = ${me.userId} returning id`);
  settle("/member", error);
}

export async function setComing(f: FormData) {
  const me = await requireUser();
  const back = f.get("from") === "member" ? "/member" : "/programmes";
  if (!me.approved || !me.member) redirect("/member");
  const error = await attempt(f.get("coming") === "yes"
    ? rows`insert into rsvps (programme_id, member_id) values (${id(f)}, ${me.member.id}) on conflict do nothing`
    : rows`delete from rsvps where programme_id = ${id(f)} and member_id = ${me.member.id}`);
  if (error) settle(back, error);
  redirect(back);
}

export async function replyToPart(f: FormData) {
  await requireUser();
  const error = await attempt(rows`select reply_to_part(${id(f)}, ${f.get("accept") === "yes"})`);
  settle("/member", error);
}

// Executive area ---------------------------------------------------------

export async function addMember(f: FormData) {
  await requireExecutive();
  const d = details(f);
  const error = await attempt(rows`insert into members (first_name, last_name, phone, birth_day, birth_month, feature_birthday, photo_consent, team, joined_on, status)
    values (${d.first_name}, ${d.last_name}, ${d.phone}, ${d.birth_day}, ${d.birth_month}, ${d.feature_birthday}, ${d.photo_consent},
      ${orNull(f, "team")}, ${orNull(f, "joined_on")}, 'active')`);
  settle("/office/members", error, "added");
}

export async function saveMember(f: FormData) {
  await requireExecutive();
  const mid = id(f);
  const d = details(f);
  const error = await change(rows`update members set first_name = ${d.first_name}, last_name = ${d.last_name}, phone = ${d.phone},
    birth_day = ${d.birth_day}, birth_month = ${d.birth_month}, feature_birthday = ${d.feature_birthday}, photo_consent = ${d.photo_consent},
    team = ${orNull(f, "team")}, joined_on = ${orNull(f, "joined_on")}, status = coalesce(${orNull(f, "status")}, status)
    where id = ${mid} returning id`);
  settle(`/office/members/${mid}`, error);
}

export async function approveMember(f: FormData) {
  await requireExecutive();
  const existing = text(f, "existing_id") ? id(f, "existing_id") : null;
  const error = await attempt(rows`select approve_member(${id(f)}, ${existing})`);
  settle("/office/members", error, "approved");
}

export async function declineMember(f: FormData) {
  await requireExecutive();
  const error = await change(rows`update members set status = 'declined' where id = ${id(f)} and status = 'waiting' returning id`);
  settle("/office/members", error, "declined");
}

const programme = (f: FormData) => ({
  title: text(f, "title"),
  summary: orNull(f, "summary"),
  details: orNull(f, "details")?.replace(/\r\n/g, "\n") ?? null,
  kind: text(f, "kind"),
  held_on: text(f, "held_on"),
  starts_at: orNull(f, "starts_at"),
  time_note: orNull(f, "time_note"),
  venue: orNull(f, "venue"),
});

/** A new picture for a programme, once anyone shown in it has agreed. */
async function programmePhoto(f: FormData, back: string) {
  const data = await photoFrom(f, back);
  if (data && !on(f, "agreed")) finish(back, "consent");
  return data;
}

export async function addProgramme(f: FormData) {
  await requireExecutive();
  const p = programme(f), pid = randomUUID(), data = await programmePhoto(f, "/office/programmes");
  const error = await attempt(rows`
    with photo as (
      insert into pictures (society_id, data, alt, in_album)
      select s.id, ${data}::bytea, ${p.title}, false from (select id from societies where listed order by created_at limit 1) s where ${data}::bytea is not null returning id
    )
    insert into programmes (id, title, summary, details, kind, held_on, starts_at, time_note, venue, picture_id)
    values (${pid}, ${p.title}, ${p.summary}, ${p.details}, ${p.kind}, ${p.held_on}, ${p.starts_at}, ${p.time_note}, ${p.venue},
      coalesce((select id from photo), (select id from pictures where id = ${orNull(f, "picture_id")} and in_album)))`);
  if (error) settle("/office/programmes", error);
  finish(`/office/programmes/${pid}`, "added");
}

export async function saveProgramme(f: FormData) {
  await requireExecutive();
  const pid = id(f), back = `/office/programmes/${pid}`, p = programme(f), data = await programmePhoto(f, back);
  const album = orNull(f, "picture_id"), changed = Boolean(data) || Boolean(album) || on(f, "no_picture");
  // A picture uploaded for this programme alone goes when it is replaced. Album pictures stay in the album.
  const error = await change(rows`
    with old as (select picture_id from programmes where id = ${pid}),
      photo as (
        insert into pictures (society_id, data, alt, in_album)
        select s.id, ${data}::bytea, ${p.title}, false from old, (select id from societies where listed order by created_at limit 1) s where ${data}::bytea is not null returning id
      ),
      gone as (delete from pictures where ${changed} and not in_album and id in (select picture_id from old) returning id)
    update programmes set title = ${p.title}, summary = ${p.summary}, details = ${p.details}, kind = ${p.kind}, held_on = ${p.held_on},
      starts_at = ${p.starts_at}, time_note = ${p.time_note}, venue = ${p.venue},
      picture_id = case when ${changed} then coalesce((select id from photo), (select id from pictures where id = ${album} and in_album)) else picture_id end
    where id = ${pid} returning id`);
  settle(back, error);
}

export async function savePlan(f: FormData) {
  await requireExecutive();
  const pid = id(f);
  const error = await attempt(rows`insert into programme_plans (programme_id, lead, goal, partner, nearby, church_support, to_confirm, notes)
    values (${pid}, ${orNull(f, "lead")}, ${orNull(f, "goal")}, ${orNull(f, "partner")}, ${orNull(f, "nearby")},
      ${on(f, "church_support")}, ${on(f, "to_confirm")}, ${orNull(f, "notes")})
    on conflict (programme_id) do update set lead = excluded.lead, goal = excluded.goal, partner = excluded.partner, nearby = excluded.nearby,
      church_support = excluded.church_support, to_confirm = excluded.to_confirm, notes = excluded.notes`);
  settle(`/office/programmes/${pid}`, error);
}

// One statement, so either the whole calendar goes in or none of it does.
export async function importCalendar(f: FormData) {
  await requireExecutive();
  const back = "/office/programmes/import";
  const year = num(f, "year");
  if (!year) finish(back, "check");
  const found = readCalendar(text(f, "file"), year);
  if (!found.rows.length || found.problems.length) finish(back, "check");
  const error = await attempt(rows`
    with given as (
      select gen_random_uuid() as id, g.* from jsonb_to_recordset(${JSON.stringify(found.rows)}::jsonb) as g(
        title text, summary text, held_on date, starts_at time, time_note text, venue text,
        lead text, goal text, partner text, nearby text, church_support boolean, to_confirm boolean, notes text)
      where not exists (select 1 from programmes p where p.held_on = g.held_on and lower(p.title) = lower(g.title))
    ), added as (
      insert into programmes (id, title, summary, held_on, starts_at, time_note, venue, published)
      select id, title, summary, held_on, starts_at, time_note, venue, ${on(f, "publish")} and not to_confirm from given
    )
    insert into programme_plans (programme_id, lead, goal, partner, nearby, church_support, to_confirm, notes)
    select id, lead, goal, partner, nearby, church_support, to_confirm, notes from given`);
  if (error) settle(back, error);
  finish("/office/programmes", "imported");
}

export async function publishProgramme(f: FormData) {
  await requireExecutive();
  const pid = id(f);
  const published = f.get("published") === "yes";
  const error = await change(rows`update programmes set published = ${published} where id = ${pid} returning id`);
  settle(`/office/programmes/${pid}`, error, published ? "published" : "hidden");
}

/** Publishes every coming draft that is not marked To confirm. */
export async function publishSettled() {
  await requireExecutive();
  const error = await change(rows`update programmes p set published = true
    where not published and held_on >= ${today()}
      and not exists (select 1 from programme_plans x where x.programme_id = p.id and x.to_confirm) returning id`);
  settle("/office/programmes", error, "publishedall");
}

export async function addPart(f: FormData) {
  await requireExecutive();
  const pid = id(f, "programme_id");
  const error = await attempt(rows`insert into programme_parts (programme_id, title, starts_at, member_id)
    values (${pid}, ${text(f, "title")}, ${orNull(f, "starts_at")}, ${orNull(f, "member_id")})`);
  settle(`/office/programmes/${pid}`, error, "added");
}

export async function assignPart(f: FormData) {
  await requireExecutive();
  const error = await change(rows`update programme_parts set member_id = ${orNull(f, "member_id")} where id = ${id(f)} returning id`);
  settle(`/office/programmes/${id(f, "programme_id")}`, error);
}

export async function removePart(f: FormData) {
  await requireExecutive();
  const error = await attempt(rows`delete from programme_parts where id = ${id(f)}`);
  settle(`/office/programmes/${id(f, "programme_id")}`, error);
}

export async function markAttendance(f: FormData) {
  await requireExecutive();
  const pid = id(f, "programme_id");
  const back = `/office/programmes/${pid}`;
  const error = await attempt(f.get("here") === "yes"
    ? rows`insert into attendance (programme_id, member_id) values (${pid}, ${id(f)}) on conflict do nothing`
    : rows`delete from attendance where programme_id = ${pid} and member_id = ${id(f)}`);
  if (error) settle(back, error);
  refresh(); // A # on its own only scrolls, and would leave the old page showing.
  redirect(`${back}#attendance`);
}

export async function addEntry(f: FormData) {
  const me = await requireExecutive();
  const date = text(f, "entry_date");
  const back = /^\d{4}-\d\d/.test(date) ? `/office/finances?month=${date.slice(0, 7)}` : "/office/finances";
  if (!me.can("fellowship_finances")) finish("/office/finances", "denied");
  const amount_pesewas = toPesewas(text(f, "amount"));
  if (!amount_pesewas) finish(back, "check");
  const dues = orNull(f, "dues_member_id");
  const error = await attempt(rows`insert into finance_entries (entry_date, description, kind, amount_pesewas, dues_member_id, dues_year)
    values (${date}, ${text(f, "description")}, ${text(f, "kind")}, ${amount_pesewas}, ${dues}, ${dues ? num(f, "dues_year") : null})`);
  settle(back, error, "added");
}

export async function voidEntry(f: FormData) {
  await requireExecutive();
  const month = /^\d{4}-\d\d$/.test(text(f, "month")) ? `?month=${text(f, "month")}` : "";
  const reason = text(f, "reason");
  if (!reason) finish(`/office/finances${month}`, "check");
  const error = await change(rows`update finance_entries set void_reason = ${reason} where id = ${id(f)} returning id`);
  settle(`/office/finances${month}`, error, "voided");
}

export async function setDuesRate(f: FormData) {
  await requireExecutive();
  const year = num(f, "year");
  const amount_pesewas = toPesewas(text(f, "amount"));
  if (!year || !amount_pesewas) finish("/office/finances", "check");
  const error = await attempt(rows`insert into dues_rates (year, amount_pesewas) values (${year}, ${amount_pesewas})
    on conflict (year) do update set amount_pesewas = excluded.amount_pesewas`);
  settle("/office/finances", error);
}

export async function setRole(f: FormData) {
  await requireExecutive();
  const error = await change(rows`update user_roles set role = ${text(f, "role")} where user_id = ${id(f)} returning user_id`, "42501");
  settle("/office/access", error);
}

export async function setPermission(f: FormData) {
  await requireExecutive();
  const error = await (f.get("grant") === "yes"
    ? attempt(rows`insert into user_permissions (user_id, permission) values (${id(f)}, ${text(f, "permission")})`)
    : change(rows`delete from user_permissions where user_id = ${id(f)} and permission = ${text(f, "permission")} returning user_id`));
  settle("/office/access", error);
}

export async function saveLink(f: FormData) {
  await requireExecutive();
  const name = text(f, "name");
  const url = text(f, "url");
  const error = await attempt(url
    ? rows`insert into site_links (name, url, members_only) values (${name}, ${url}, ${name === "whatsapp"}) on conflict (name) do update set url = excluded.url`
    : rows`delete from site_links where name = ${name}`);
  settle("/office/access", error);
}

// Public pages -----------------------------------------------------------

const pagesFor = (f: FormData) => `/office/pages?society=${id(f, "society_id")}`;

export async function saveSociety(f: FormData) {
  await requireExecutive();
  const error = await change(rows`update societies set name = ${text(f, "name")}, circuit = ${orNull(f, "circuit")}, about = ${orNull(f, "about")},
    meets = ${orNull(f, "meets")}, map_url = ${orNull(f, "map_url")}, theme_year = ${num(f, "theme_year")}, theme = ${orNull(f, "theme")}, scripture = ${orNull(f, "scripture")},
    hymn = ${orNull(f, "hymn")} where id = ${id(f, "society_id")} returning id`);
  settle(pagesFor(f), error);
}

export async function addSociety(f: FormData) {
  await requireExecutive();
  const name = text(f, "name");
  const slug = name.normalize("NFKD").toLowerCase().replace(/\bsociety\b/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  let sid = "";
  const error = await attempt(rows<{ id: string }>`insert into societies (slug, name, circuit) values (${slug}, ${name}, ${orNull(f, "circuit")}) returning id`
    .then(([r]) => { sid = r.id; }));
  if (error) settle("/office/pages", error);
  finish(`/office/pages?society=${sid}`, "added");
}

export async function listSociety(f: FormData) {
  await requireExecutive();
  const listed = f.get("listed") === "yes";
  const error = await change(rows`update societies set listed = ${listed} where id = ${id(f, "society_id")} returning id`);
  settle(pagesFor(f), error, listed ? "published" : "hidden");
}

/** The uploaded photo, or null if none was chosen. PhotoInput has already shrunk it. */
async function photoFrom(f: FormData, back?: string) {
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) return null;
  const data = Buffer.from(await file.arrayBuffer());
  if (data.length > 1_000_000 || data.subarray(0, 3).toString("hex") !== "ffd8ff") finish(back ?? pagesFor(f), "photo");
  return data;
}

export async function addPicture(f: FormData) {
  await requireExecutive();
  if (!on(f, "agreed")) finish(pagesFor(f), "consent");
  const data = await photoFrom(f);
  if (!data) finish(pagesFor(f), "photo");
  const error = await attempt(rows`insert into pictures (society_id, data, alt) values (${id(f, "society_id")}, ${data}, ${text(f, "alt")})`);
  settle(pagesFor(f), error, "added");
}

export async function removePicture(f: FormData) {
  await requireExecutive();
  const error = await change(rows`delete from pictures where id = ${id(f)} returning id`);
  settle(pagesFor(f), error);
}

export async function addOfficer(f: FormData) {
  await requireExecutive();
  if (!on(f, "agreed")) finish(pagesFor(f), "consent");
  const sid = id(f, "society_id");
  const data = await photoFrom(f);
  const error = await attempt(rows`
    with photo as (
      insert into pictures (society_id, data, alt, in_album) select ${sid}, ${data}::bytea, ${text(f, "name")}, false where ${data}::bytea is not null returning id
    )
    insert into officers (society_id, name, post, position, picture_id)
    values (${sid}, ${text(f, "name")}, ${text(f, "post")}, ${num(f, "position") ?? 99}, (select id from photo))`);
  settle(pagesFor(f), error, "added");
}

export async function saveOfficer(f: FormData) {
  await requireExecutive();
  const oid = id(f), sid = id(f, "society_id");
  const data = await photoFrom(f);
  if (data && !on(f, "agreed")) finish(pagesFor(f), "consent");
  // A new photo replaces the old one, which is deleted. Without one, the old photo stays.
  const error = await change(rows`
    with old as (select picture_id from officers where id = ${oid} and society_id = ${sid}),
      photo as (
        insert into pictures (society_id, data, alt, in_album) select ${sid}, ${data}::bytea, ${text(f, "name")}, false from old where ${data}::bytea is not null returning id
      ),
      gone as (delete from pictures where ${data}::bytea is not null and not in_album and id in (select picture_id from old) returning id)
    update officers set name = ${text(f, "name")}, post = ${text(f, "post")}, position = ${num(f, "position") ?? 99},
      picture_id = coalesce((select id from photo), picture_id)
    where id = ${oid} and society_id = ${sid} returning id`);
  settle(pagesFor(f), error);
}

export async function removeOfficer(f: FormData) {
  await requireExecutive();
  // Their photo goes too: it was added only for this.
  const error = await change(rows`
    with gone as (delete from officers where id = ${id(f)} returning id, picture_id),
      photo as (delete from pictures where id in (select picture_id from gone) and not in_album returning id)
    select id from gone`);
  settle(pagesFor(f), error);
}

// Shop -------------------------------------------------------------------

/** The part of the admin shop that a listing is in. */
const shopPart = (f: FormData) => `/office/shop${["business", "service"].includes(text(f, "kind")) ? `?part=${text(f, "kind")}` : ""}`;

/** Where a listing stands, as the person making the change sees it. */
const listingNow = async (which: string) => (await rows<{ status: string }>`select status from listings where id = ${which}`)[0]?.status;

/** An executive adds or changes a listing for a member. */
export async function officeSaveListing(f: FormData) {
  await requireExecutive();
  const back = shopPart(f), old = f.has("id"), which = old ? id(f) : randomUUID();
  if (!on(f, "agreed")) finish(back, "check");
  const data = await photoFrom(f, back);
  const was = await listingNow(which);
  const error = await attempt(rows`select office_save_listing(${which}, ${old ? null : text(f, "owner")}, ${old ? num(f, "seen") : null}, ${text(f, "kind")}, ${text(f, "name")},
    ${text(f, "about").replace(/\r\n/g, "\n")}, ${orNull(f, "price")}, ${orNull(f, "place")}, ${text(f, "phone")}, ${data}, ${on(f, "no_picture")})`);
  if (!error && was !== await listingNow(which)) after(() => tellAboutListing(which));
  settle(back, error, old ? "saved" : "added");
}

/** Adds one of the member's own listings, or changes it. It then waits for an executive. */
export async function saveListing(f: FormData) {
  const me = await requireUser(), back = "/member/listings";
  if (!me.approved) redirect("/member");
  if (!on(f, "agreed")) finish(back, "check");
  const data = await photoFrom(f, back);
  const which = f.has("id") ? id(f) : randomUUID(), was = await listingNow(which);
  const error = await attempt(rows`select save_listing(${which}, ${text(f, "kind")}, ${text(f, "name")}, ${text(f, "about").replace(/\r\n/g, "\n")},
    ${orNull(f, "price")}, ${orNull(f, "place")}, ${text(f, "phone")}, ${data}, ${on(f, "no_picture")})`);
  // A change to one already waiting is not news.
  if (!error && was !== "waiting") after(() => tellAboutListing(which));
  settle(back, error, "listed");
}

export async function pauseListing(f: FormData) {
  await requireUser();
  settle("/member/listings", await attempt(rows`select pause_listing(${id(f)}, ${f.get("off") === "yes"})`));
}

export async function removeListing(f: FormData) {
  await requireUser();
  settle(f.get("from") === "office" ? shopPart(f) : "/member/listings", await change(rows`delete from listings where id = ${id(f)} returning id`), "deleted");
}

export async function reviewListing(f: FormData) {
  await requireExecutive();
  const approve = f.get("approve") === "yes", which = id(f);
  const error = await attempt(rows`select review_listing(${which}, ${num(f, "seen")}, ${approve}, ${text(f, "note")})`);
  if (!error) after(() => tellAboutListing(which));
  settle(shopPart(f), error, approve ? "listingok" : "listingback");
}

export async function placeOrder(f: FormData) {
  const oid = id(f, "order_id");
  if (!(await withinLimit(`order-from:${await from()}`, 60, 3600))) finish("/shop", "slow");
  let wanted: { option: string; quantity: number }[] = [];
  try {
    wanted = Object.entries(JSON.parse(text(f, "lines")) as Record<string, unknown>).map(([option, q]) => ({ option, quantity: Number(q) }));
  } catch { /* An unreadable basket is an empty one. */ }
  if (!wanted.length || wanted.some((w) => !isId(w.option) || !Number.isInteger(w.quantity))) finish("/shop", "check");
  const error = await attempt(rows`select place_order(${oid}, ${text(f, "name")}, ${text(f, "phone")}, ${text(f, "pay_by") === "momo" ? "momo" : "pickup"},
    ${JSON.stringify(wanted)}::jsonb, ${num(f, "total")})`);
  if (error) settle("/shop", error);
  redirect(`/shop/order/${oid}`);
}

export async function sayPaid(f: FormData) {
  const back = `/shop/order/${id(f)}`;
  if (!(await withinLimit(`paid:${id(f)}`, 10, 3600))) finish(back, "slow");
  settle(back, await attempt(rows`select say_paid(${id(f)}, ${text(f, "reference")})`), "momo");
}

export async function moveOrder(f: FormData) {
  await requireExecutive();
  settle("/office/shop", await attempt(rows`select move_order(${id(f)}, ${text(f, "step")})`));
}

/** The rows of the sizes table. Rows left empty are skipped. */
function sizes(f: FormData) {
  const all = (k: string) => f.getAll(k).map((v) => String(v).trim());
  const [ids, labels, stock, was] = [all("option_id"), all("label"), all("stock"), all("was")];
  return stock.map((s, i) => ({ id: ids[i] || null, label: labels[i] ?? "", stock: s, was: Number(was[i]) || 0, position: i }))
    .filter((o) => o.id || o.label || o.stock).map((o) => ({ ...o, stock: Number(o.stock || 0) }));
}

export async function addProduct(f: FormData) {
  await requireExecutive();
  const back = "/office/shop", pid = randomUUID(), price = toPesewas(text(f, "price")), options = sizes(f);
  if (!price || !options.length || options.some((o) => !Number.isInteger(o.stock))) finish(back, "check");
  const data = await photoFrom(f, back);
  const error = await attempt(rows`
    with photo as (
      insert into pictures (society_id, data, alt, in_album)
      select id, ${data}::bytea, ${text(f, "name")}, false from (select id from societies where listed order by created_at limit 1) s where ${data}::bytea is not null returning id
    ), added as (
      insert into products (id, name, about, price_pesewas, position, listed, picture_id)
      values (${pid}, ${text(f, "name")}, ${orNull(f, "about")}, ${price}, ${num(f, "position") ?? 99}, ${on(f, "listed")}, (select id from photo))
    )
    insert into product_options (product_id, label, stock, position)
    select ${pid}, label, stock, position from jsonb_to_recordset(${JSON.stringify(options)}::jsonb) as o(label text, stock int, position int)`);
  settle(back, error, "added");
}

export async function saveProduct(f: FormData) {
  await requireExecutive();
  const back = "/office/shop", pid = id(f), price = toPesewas(text(f, "price")), options = sizes(f);
  if (!price || options.some((o) => !Number.isInteger(o.stock))) finish(back, "check");
  const data = await photoFrom(f, back);
  // Stock moves by the difference typed in, so an order made meanwhile still counts.
  const error = await change(rows`
    with old as (select picture_id from products where id = ${pid}),
      photo as (
        insert into pictures (society_id, data, alt, in_album)
        select s.id, ${data}::bytea, ${text(f, "name")}, false from old, (select id from societies where listed order by created_at limit 1) s where ${data}::bytea is not null returning id
      ),
      gone as (delete from pictures where ${data}::bytea is not null and not in_album and id in (select picture_id from old) returning id),
      given as (select * from jsonb_to_recordset(${JSON.stringify(options)}::jsonb) as o(id uuid, label text, stock int, was int, position int)),
      kept as (update product_options o set label = g.label, stock = o.stock + g.stock - g.was from given g where o.id = g.id and o.product_id = ${pid} returning o.id),
      fresh as (insert into product_options (product_id, label, stock, position) select ${pid}, label, stock, position from given where id is null returning id)
    update products set name = ${text(f, "name")}, about = ${orNull(f, "about")}, price_pesewas = ${price}, position = ${num(f, "position") ?? 99},
      listed = ${on(f, "listed")}, picture_id = coalesce((select id from photo), picture_id)
    where id = ${pid} returning id`);
  settle(back, error);
}

export async function removeProduct(f: FormData) {
  await requireExecutive();
  const error = await change(rows`
    with gone as (delete from products where id = ${id(f)} returning id, picture_id),
      photo as (delete from pictures where id in (select picture_id from gone) and not in_album returning id)
    select id from gone`);
  settle("/office/shop", error);
}

export async function saveShop(f: FormData) {
  await requireExecutive();
  const error = await change(rows`update shop_settings set open = ${on(f, "open")}, pickup_note = ${text(f, "pickup_note")}, hold_days = ${num(f, "hold_days")},
    momo_number = ${orNull(f, "momo_number")}, momo_name = ${orNull(f, "momo_name")} returning only_one`, "42501");
  settle("/office/shop", error);
}

const salesPage = (f: FormData, month: string) => f.get("from") === "money" ? `/office/shop/money${/^\d{4}-\d\d$/.test(month) ? `?month=${month}` : ""}` : "/office/shop";

/** Sales made in person, written down by hand. */
export async function recordSales(f: FormData) {
  await requireExecutive();
  const date = text(f, "entry_date"), back = salesPage(f, date.slice(0, 7)), given = text(f, "collected"), collected = given ? toPesewas(given) : null;
  const sold = [...f].filter(([k, v]) => k.startsWith("sold-") && Number(v) > 0).map(([k, v]) => ({ option: k.slice(5), quantity: Number(v) }));
  if ((given && !collected) || (!given && !sold.length) || sold.some((s) => !isId(s.option) || !Number.isInteger(s.quantity))) finish(back, "nosales");
  settle(back, await attempt(rows`select record_sales(${id(f)}, ${date}, ${text(f, "covers")}, ${orNull(f, "note")}, ${collected}, ${JSON.stringify(sold)}::jsonb)`), "salesin");
}

export async function voidSales(f: FormData) {
  await requireExecutive();
  const back = salesPage(f, text(f, "month"));
  if (!text(f, "reason")) finish(back, "check");
  settle(back, await attempt(rows`select void_sales(${id(f)}, ${text(f, "reason")})`), "voided");
}

export async function addShopCost(f: FormData) {
  await requireExecutive();
  const date = text(f, "entry_date"), amount = toPesewas(text(f, "amount"));
  const back = /^\d{4}-\d\d/.test(date) ? `/office/shop/money?month=${date.slice(0, 7)}` : "/office/shop/money";
  if (!amount) finish(back, "check");
  settle(back, await attempt(rows`insert into shop_costs (entry_date, description, kind, amount_pesewas)
    values (${date}, ${text(f, "description")}, ${text(f, "kind")}, ${amount})`), "added");
}

export async function voidShopCost(f: FormData) {
  await requireExecutive();
  const back = `/office/shop/money${/^\d{4}-\d\d$/.test(text(f, "month")) ? `?month=${text(f, "month")}` : ""}`;
  if (!text(f, "reason")) finish(back, "check");
  settle(back, await change(rows`update shop_costs set void_reason = ${text(f, "reason")} where id = ${id(f)} returning id`), "voided");
}

// Challenges -------------------------------------------------------------

export async function doStep(f: FormData) {
  const me = await requireUser();
  if (!me.approved) redirect("/member");
  const step = id(f, "step"), learned = text(f, "learned"), who = me.member!.id;
  const [had] = learned ? await rows<{ status: string }>`select status from challenge_learnings where step_id = ${step} and member_id = ${who}` : [];
  const error = await attempt(rows`select do_step(${step}, null, ${learned})`);
  if (error) settle("/challenges", error);
  // New, or sent again. A change to one already waiting is not news.
  if (learned && (!had || had.status === "again")) after(() => tellReviewers(step, who));
  refresh();
  redirect(`/challenges#c-${id(f, "challenge")}`);
}

/** One answer in the quiz game. The first answer stands, so sending it twice is safe. */
export async function answerQuiz(challenge: string, step: string, choice: number): Promise<{ problem?: string; marks: Answered[] }> {
  const me = await getMe();
  if (!me?.approved) return { problem: "You’ve been signed out. Sign in again to carry on.", marks: [] };
  if (!isId(challenge) || !isId(step) || !Number.isInteger(choice)) return { problem: MESSAGES.check, marks: [] };
  const error = await attempt(rows`select do_step(${step}, ${choice}, '')`);
  if (error) {
    const known: Record<string, string> = { P0002: "This quiz has closed, so that answer wasn’t counted.", MYF05: MESSAGES.noteam };
    if (!known[error.code ?? ""]) console.error("Quiz answer", error.code, error.message);
    return { problem: known[error.code ?? ""] ?? "That didn’t go through. Press your answer again.", marks: [] };
  }
  return { marks: await rows<Answered>`select m.* from my_marks() m join challenge_steps s on s.id = m.step_id where s.challenge_id = ${challenge}` };
}

export async function enterChallenge(f: FormData) {
  const me = await requireUser();
  if (!me.approved) redirect("/member");
  const error = await attempt(rows`select enter_challenge(${id(f, "challenge")}, ${f.get("way") === "team"})`);
  if (error) settle("/challenges", error);
  const [quiz] = await rows`select 1 from challenges where id = ${id(f, "challenge")} and kind = 'quiz'`;
  if (quiz) redirect(`/challenges/${id(f, "challenge")}`);
  refresh();
  redirect(`/challenges#c-${id(f, "challenge")}`);
}

const lines = (f: FormData, k: string) => text(f, k).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export async function addChallenge(f: FormData) {
  await requireExecutive();
  const cid = randomUUID(), kind = text(f, "kind");
  const error = await attempt(rows`insert into challenges (id, title, summary, kind, mode, starts_on, ends_on)
    values (${cid}, ${text(f, "title")}, ${orNull(f, "summary")}, ${kind}, ${text(f, "mode")}, ${text(f, "starts_on")}, ${orNull(f, "ends_on")})`);
  if (error) settle("/office/challenges", error);
  finish(`/office/challenges/${cid}`, "added");
}

// One statement, so either the whole bank goes in or none of it does. Always as
// drafts. A title already here in the same year is left alone.
export async function importBank(f: FormData) {
  await requireExecutive();
  const found = readBank(text(f, "file"));
  if (!found.list.length || found.problems.length) finish("/office/challenges/import", "check");
  const error = await attempt(rows`
    with given as (
      select gen_random_uuid() as id, g.* from jsonb_to_recordset(${JSON.stringify(found.list)}::jsonb) as g(
        title text, summary text, kind text, mode text, starts_on date, ends_on date, steps jsonb)
      where not exists (select 1 from challenges c where lower(c.title) = lower(g.title) and extract(year from c.starts_on) = extract(year from g.starts_on))
    ), c as (
      insert into challenges (id, title, summary, kind, mode, starts_on, ends_on) select id, title, summary, kind, mode, starts_on, ends_on from given
    ), s as (
      select gen_random_uuid() as id, given.id as challenge_id, x.n, x.s->>'title' as title, (x.s->>'correct')::int as correct,
        array(select jsonb_array_elements_text(x.s->'choices')) as choices
      from given, jsonb_array_elements(given.steps) with ordinality as x(s, n)
    ), t as (
      insert into challenge_steps (id, challenge_id, position, title, choices) select id, challenge_id, n, title, choices from s
    )
    insert into challenge_answers (step_id, correct) select id, correct from s where correct is not null`);
  if (error) settle("/office/challenges/import", error);
  finish("/office/challenges", "banked");
}

/** Only a draft, and only if nobody has done any of it: the database refuses otherwise. */
export async function removeChallenge(f: FormData) {
  await requireExecutive();
  const error = await change(rows`delete from challenges where id = ${id(f, "challenge")} and not published returning id`);
  if (error) settle(challengeFor(f), error);
  finish("/office/challenges", "removed");
}

const challengeFor = (f: FormData) => `/office/challenges/${id(f, "challenge")}`;

export async function saveChallenge(f: FormData) {
  await requireExecutive();
  settle(challengeFor(f), await change(rows`update challenges set title = ${text(f, "title")}, summary = ${orNull(f, "summary")},
    mode = ${text(f, "mode")}, starts_on = ${text(f, "starts_on")}, ends_on = ${orNull(f, "ends_on")} where id = ${id(f, "challenge")} returning id`));
}

export async function reviewLearning(f: FormData) {
  await requireExecutive();
  const approve = f.get("approve") === "yes", step = id(f, "step"), who = id(f, "member"), note = text(f, "note");
  const error = await attempt(rows`select review_learning(${step}, ${who}, ${approve}, ${text(f, "seen")}, ${note})`);
  if (!error) after(() => tellWriter(step, who, approve, note));
  settle(challengeFor(f), error, approve ? "lessonok" : "lessonback");
}

export async function publishChallenge(f: FormData) {
  await requireExecutive();
  const cid = id(f, "challenge"), published = f.get("published") === "yes";
  if (published && !(await rows`select 1 from challenge_steps where challenge_id = ${cid} limit 1`).length) finish(challengeFor(f), "nosteps");
  settle(challengeFor(f), await change(rows`update challenges set published = ${published} where id = ${cid} returning id`), published ? "published" : "hidden");
}

export async function addReadings(f: FormData) {
  await requireExecutive();
  const cid = id(f, "challenge"), given = lines(f, "readings");
  if (!given.length) finish(challengeFor(f), "check");
  settle(challengeFor(f), await attempt(rows`insert into challenge_steps (challenge_id, position, title)
    select ${cid}, (select coalesce(max(position), 0) from challenge_steps where challenge_id = ${cid}) + n, t
    from unnest(${given}::text[]) with ordinality as g(t, n)`), "added");
}

/** The choices that were filled in, and which of those is right. */
function answers(f: FormData) {
  const all = f.getAll("option").map((v) => String(v).trim()), right = all[(num(f, "correct") ?? 0) - 1];
  const options = all.filter(Boolean);
  return { options, correct: right ? options.indexOf(right) + 1 : 0, fine: Boolean(right) && options.length > 1 && new Set(options).size === options.length };
}

export async function addQuestion(f: FormData) {
  await requireExecutive();
  const a = answers(f);
  if (!a.fine) finish(challengeFor(f), "check");
  settle(challengeFor(f), await attempt(rows`select add_question(${id(f, "challenge")}, ${text(f, "title")}, ${a.options}::text[], ${a.correct})`), "added");
}

export async function saveStep(f: FormData) {
  await requireExecutive();
  const sid = id(f);
  if (!f.has("option")) settle(challengeFor(f), await change(rows`update challenge_steps set title = ${text(f, "title")} where id = ${sid} returning id`));
  const a = answers(f);
  // Each choice keeps its number, because members' answers are stored by number.
  if (!a.fine || a.options.length !== f.getAll("option").length) finish(challengeFor(f), "check");
  settle(challengeFor(f), await change(rows`
    with s as (update challenge_steps set title = ${text(f, "title")}, choices = ${a.options}::text[] where id = ${sid} and cardinality(choices) = ${a.options.length} returning id)
    update challenge_answers set correct = ${a.correct} where step_id in (select id from s) returning step_id`));
}

export async function removeStep(f: FormData) {
  await requireExecutive();
  settle(challengeFor(f), await change(rows`delete from challenge_steps where id = ${id(f)} returning id`));
}
