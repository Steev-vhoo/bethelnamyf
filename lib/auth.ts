import "server-only";
import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { headers } from "next/headers";
import { cache } from "react";
import { pool } from "./pool";

const e = process.env;
const site = e.SITE_URL || (e.VERCEL_PROJECT_PRODUCTION_URL ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const googleSignIn = Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);

// Sign-in. An email is always proved with a code before the account exists, so
// nobody can set a password on someone else's address.
export const auth = betterAuth({
  baseURL: site,
  // Without its own secret, one is worked out from the private database address.
  secret: e.BETTER_AUTH_SECRET || createHash("sha256").update(`bethel sign-in ${e.DATABASE_URL}`).digest("hex"),
  database: pool,
  telemetry: { enabled: false },
  advanced: { database: { generateId: "uuid" } },
  user: { modelName: "auth_users" },
  session: { modelName: "auth_sessions", expiresIn: 60 * 60 * 24 * 30 },
  account: { modelName: "auth_accounts" },
  verification: { modelName: "auth_codes" },
  emailAndPassword: { enabled: true, disableSignUp: true, requireEmailVerification: true, minPasswordLength: 8 },
  socialProviders: googleSignIn ? { google: { clientId: e.GOOGLE_CLIENT_ID!, clientSecret: e.GOOGLE_CLIENT_SECRET! } } : {},
  plugins: [
    emailOTP({
      expiresIn: 60 * 15,
      storeOTP: "hashed",
      // app/actions.ts makes the code and sends it, so a failure can be shown.
      async sendVerificationOTP() { throw new Error("Not used"); },
    }),
    nextCookies(),
  ],
});

const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));
export const getUserId = async () => (await getSession())?.user.id ?? null;
export const getLogin = async () => {
  const s = await getSession();
  return s && { userId: s.user.id, email: s.user.email, since: s.session.createdAt };
};

/** True once the person has some way back in: a password or Google. */
export async function canReturn(userId: string) {
  return (await (await auth.$context).internalAdapter.findAccounts(userId)).length > 0;
}
async function hasPassword(userId: string) {
  return Boolean(await (await auth.$context).internalAdapter.findCredentialAccount(userId));
}
export async function setPassword(userId: string, password: string) {
  const { internalAdapter, password: tools } = await auth.$context;
  const hash = await tools.hash(password);
  if (await hasPassword(userId)) await internalAdapter.updatePassword(userId, hash);
  else await internalAdapter.linkAccount({ userId, accountId: userId, providerId: "credential", password: hash });
}
export async function signOutEverywhere(userId: string) {
  await (await auth.$context).internalAdapter.deleteUserSessions(userId);
}

/** False once this key has been used more than `most` times in the period. */
export async function withinLimit(key: string, most: number, seconds: number) {
  const { rows } = await pool.query("select public.within_limit($1, $2, $3) as ok", [key, most, seconds]);
  return rows[0].ok as boolean;
}

/** Makes the person named in the settings the first super admin, once. */
export async function claimFirstSuperAdmin(userId: string, email: string) {
  const first = e.FIRST_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (first && first === email.toLowerCase()) await pool.query("select public.claim_first_super_admin($1)", [userId]);
}
