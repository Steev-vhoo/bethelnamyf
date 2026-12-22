// Wipes the LOCAL database and fills it with made-up sample data.
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { hashPassword } from "better-auth/crypto";
import pg from "pg";

const url = process.env.DATABASE_URL ?? "";
if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname) || process.env.VERCEL) {
  throw new Error("This wipes everything, so it only runs on a local database.");
}
const db = new pg.Client({ connectionString: url });
await db.connect();
await db.query("drop schema public cascade; create schema public;");
execFileSync(process.execPath, ["scripts/migrate.mjs"], { stdio: "inherit", env: { ...process.env, DATABASE_URL_UNPOOLED: url } });
await db.query("select set_config('seed.password_hash', $1, false)", [await hashPassword("sample-password")]);
await db.query(await readFile(new URL("../db/seed.sql", import.meta.url), "utf8"));
await db.end();
console.log("Sample data loaded.");
