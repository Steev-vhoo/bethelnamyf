"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "@/lib/database.types";
import { toPesewas } from "@/lib/format";
import { finish, settle } from "@/lib/messages";
import { requireExecutive, requireUser, type Permission, type Role } from "@/lib/session";
import { db } from "@/lib/supabase";

// Anyone can call these directly, not just through our forms. Every one checks
// who is asking, and the database checks again.

type Enums = Database["public"]["Enums"];
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const orNull = (f: FormData, k: string) => text(f, k) || null;
const num = (f: FormData, k: string) => (/^\d+$/.test(text(f, k)) ? Number(text(f, k)) : null);
const on = (f: FormData, k: string) => f.get(k) === "on";
function id(f: FormData, k = "id") {
  const v = text(f, k);
  if (!/^[0-9a-f-]{36}$/i.test(v)) throw new Error("Bad id");
  return v;
}
const siteUrl = async () => {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
};

// Accounts ---------------------------------------------------------------

export async function signIn(f: FormData) {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) finish("/sign-in", error.code === "email_not_confirmed" ? "unconfirmed" : error.status === 429 ? "slow" : "login");
  redirect("/member");
}

export async function signInWithGoogle() {
  const { data, error } = await (await db()).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteUrl()}/auth/callback` },
  });
  if (error || !data.url) finish("/sign-in", "wrong");
  redirect(data.url);
}

export async function createAccount(f: FormData) {
  const email = text(f, "email");
  const { data, error } = await (await db()).auth.signUp({ email, password: String(f.get("password") ?? "") });
  if (error) finish("/join", error.code === "weak_password" ? "weak" : error.status === 429 ? "slow" : "check");
  redirect(data.session ? "/join" : `/join?email=${encodeURIComponent(email)}`);
}

export async function confirmCode(f: FormData) {
  const email = text(f, "email");
  const { error } = await (await db()).auth.verifyOtp({ email, token: text(f, "code"), type: "email" });
  if (error) finish(`/join?email=${encodeURIComponent(email)}`, "code");
  redirect("/join");
}

export async function resendCode(f: FormData) {
  const email = text(f, "email");
  const { error } = await (await db()).auth.resend({ type: "signup", email });
  finish(`/join?email=${encodeURIComponent(email)}`, error?.status === 429 ? "slow" : "sent");
}

export async function forgotPassword(f: FormData) {
  const { error } = await (await db()).auth.resetPasswordForEmail(text(f, "email"));
  finish("/forgot", error?.status === 429 ? "slow" : "sent");
}

export async function newPassword(f: FormData) {
  await requireUser();
  const { error } = await (await db()).auth.updateUser({ password: String(f.get("password") ?? "") });
  if (error) finish("/new-password", error.code === "weak_password" ? "weak" : "check");
  finish("/member", "password");
}

export async function signOut() {
  await (await db()).auth.signOut({ scope: "local" });
  redirect("/");
}

// Members ----------------------------------------------------------------

export async function requestToJoin(f: FormData) {
  await requireUser();
  if (!on(f, "over_18")) finish("/join", "adult");
  const birth_day = num(f, "birth_day");
  const birth_month = num(f, "birth_month");
  if (!birth_day || !birth_month) finish("/join", "check");
  const { error } = await (await db()).rpc("request_to_join", {
    first_name: text(f, "first_name"),
    last_name: text(f, "last_name"),
    phone: text(f, "phone"),
    birth_day,
    birth_month,
    over_18: true,
    feature_birthday: on(f, "feature_birthday"),
  });
  if (error) settle("/join", error);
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
  const { error } = await (await db()).from("members").update(details(f)).eq("user_id", me.userId).select("id").single();
  settle("/member", error);
}

export async function setComing(f: FormData) {
  const me = await requireUser();
  const back = f.get("from") === "member" ? "/member" : "/programmes";
  if (!me.approved || !me.member) redirect("/member");
  const row = { programme_id: id(f), member_id: me.member.id };
  const t = (await db()).from("rsvps");
  const { error } = f.get("coming") === "yes" ? await t.insert(row) : await t.delete().match(row);
  // Pressing the button twice is not a mistake worth reporting.
  if (error && error.code !== "23505") settle(back, error);
  redirect(back);
}

export async function replyToPart(f: FormData) {
  await requireUser();
  const { error } = await (await db()).rpc("reply_to_part", { part_id: id(f), accept: f.get("accept") === "yes" });
  settle("/member", error);
}

// Executive area ---------------------------------------------------------

export async function addMember(f: FormData) {
  await requireExecutive();
  const { error } = await (await db()).from("members").insert({ ...details(f), team: orNull(f, "team"), joined_on: orNull(f, "joined_on"), status: "active" });
  settle("/office/members", error, "added");
}

export async function saveMember(f: FormData) {
  await requireExecutive();
  const mid = id(f);
  const status = text(f, "status") as Enums["member_status"];
  const { error } = await (await db())
    .from("members")
    .update({ ...details(f), team: orNull(f, "team"), joined_on: orNull(f, "joined_on"), ...(status ? { status } : {}) })
    .eq("id", mid)
    .select("id")
    .single();
  settle(`/office/members/${mid}`, error);
}

export async function approveMember(f: FormData) {
  await requireExecutive();
  const existing = text(f, "existing_id");
  const { error } = await (await db()).rpc("approve_member", { request_id: id(f), ...(existing ? { existing_id: id(f, "existing_id") } : {}) });
  settle("/office/members", error, "approved");
}

export async function declineMember(f: FormData) {
  await requireExecutive();
  const { error } = await (await db()).from("members").update({ status: "declined" }).eq("id", id(f)).eq("status", "waiting").select("id").single();
  settle("/office/members", error, "declined");
}

const programme = (f: FormData) => ({
  title: text(f, "title"),
  summary: orNull(f, "summary"),
  kind: text(f, "kind") as Enums["programme_kind"],
  held_on: text(f, "held_on"),
  starts_at: orNull(f, "starts_at"),
  time_note: orNull(f, "time_note"),
  venue: orNull(f, "venue"),
});

export async function addProgramme(f: FormData) {
  await requireExecutive();
  const { data, error } = await (await db()).from("programmes").insert(programme(f)).select("id").single();
  if (error) settle("/office/programmes", error);
  finish(`/office/programmes/${data.id}`, "added");
}

export async function saveProgramme(f: FormData) {
  await requireExecutive();
  const pid = id(f);
  const { error } = await (await db()).from("programmes").update(programme(f)).eq("id", pid).select("id").single();
  settle(`/office/programmes/${pid}`, error);
}

export async function publishProgramme(f: FormData) {
  await requireExecutive();
  const pid = id(f);
  const published = f.get("published") === "yes";
  const { error } = await (await db()).from("programmes").update({ published }).eq("id", pid).select("id").single();
  settle(`/office/programmes/${pid}`, error, published ? "published" : "hidden");
}

export async function addPart(f: FormData) {
  await requireExecutive();
  const pid = id(f, "programme_id");
  const { error } = await (await db())
    .from("programme_parts")
    .insert({ programme_id: pid, title: text(f, "title"), starts_at: orNull(f, "starts_at"), member_id: orNull(f, "member_id") });
  settle(`/office/programmes/${pid}`, error, "added");
}

export async function assignPart(f: FormData) {
  await requireExecutive();
  const { error } = await (await db()).from("programme_parts").update({ member_id: orNull(f, "member_id") }).eq("id", id(f)).select("id").single();
  settle(`/office/programmes/${id(f, "programme_id")}`, error);
}

export async function removePart(f: FormData) {
  await requireExecutive();
  const { error } = await (await db()).from("programme_parts").delete().eq("id", id(f));
  settle(`/office/programmes/${id(f, "programme_id")}`, error);
}

export async function markAttendance(f: FormData) {
  await requireExecutive();
  const row = { programme_id: id(f, "programme_id"), member_id: id(f) };
  const back = `/office/programmes/${row.programme_id}`;
  const t = (await db()).from("attendance");
  const { error } = f.get("here") === "yes" ? await t.insert(row) : await t.delete().match(row);
  if (error && error.code !== "23505") settle(back, error);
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
  const { error } = await (await db()).from("finance_entries").insert({
    entry_date: date,
    description: text(f, "description"),
    kind: text(f, "kind") as Enums["entry_kind"],
    amount_pesewas,
    dues_member_id: dues,
    dues_year: dues ? num(f, "dues_year") : null,
  });
  settle(back, error, "added");
}

export async function voidEntry(f: FormData) {
  await requireExecutive();
  const month = /^\d{4}-\d\d$/.test(text(f, "month")) ? `?month=${text(f, "month")}` : "";
  const reason = text(f, "reason");
  if (!reason) finish(`/office/finances${month}`, "check");
  const { error } = await (await db()).from("finance_entries").update({ void_reason: reason }).eq("id", id(f)).select("id").single();
  settle(`/office/finances${month}`, error, "voided");
}

export async function setDuesRate(f: FormData) {
  await requireExecutive();
  const year = num(f, "year");
  const amount_pesewas = toPesewas(text(f, "amount"));
  if (!year || !amount_pesewas) finish("/office/finances", "check");
  const { error } = await (await db()).from("dues_rates").upsert({ year, amount_pesewas });
  settle("/office/finances", error);
}

export async function setRole(f: FormData) {
  await requireExecutive();
  const { error } = await (await db()).from("user_roles").update({ role: text(f, "role") as Role }).eq("user_id", id(f)).select("user_id").single();
  settle("/office/access", error?.code === "PGRST116" ? { code: "42501", message: "" } : error);
}

export async function setPermission(f: FormData) {
  await requireExecutive();
  const row = { user_id: id(f), permission: text(f, "permission") as Permission };
  const t = (await db()).from("user_permissions");
  const { error } = f.get("grant") === "yes" ? await t.insert(row) : await t.delete().match(row);
  settle("/office/access", error);
}

export async function saveLink(f: FormData) {
  await requireExecutive();
  const name = text(f, "name");
  const url = text(f, "url");
  const t = (await db()).from("site_links");
  const { error } = url ? await t.upsert({ name, url, members_only: name === "whatsapp" }) : await t.delete().eq("name", name);
  settle("/office/access", error);
}
