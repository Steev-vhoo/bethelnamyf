// Brings the database up to date. Runs before each production build on Vercel,
// and by hand with `npm run db:migrate`. Each file runs once, all or nothing.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const e = process.env;
if (process.argv.includes("--on-deploy") && e.VERCEL_ENV !== "production") {
  console.log("Not a production deployment, so the database is left alone.");
  process.exit(0);
}
const url = e.DATABASE_URL_UNPOOLED || e.DATABASE_URL;
if (!url) {
  console.log("No database is connected yet, so there is nothing to update.");
  process.exit(0);
}
const db = new pg.Client({ connectionString: url, connectionTimeoutMillis: 20_000 });
await db.connect();
try {
  // Two deployments at once take turns.
  await db.query("select pg_advisory_lock(hashtext('bethel_migrations'))");
  await db.query("create table if not exists public.migrations (name text primary key, ran_at timestamptz not null default now())");
  const done = new Set((await db.query("select name from public.migrations")).rows.map((r) => r.name));
  const dir = new URL("../db/migrations/", import.meta.url);
  for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await db.query("begin");
    try {
      await db.query(await readFile(new URL(name, dir), "utf8"));
      await db.query("insert into public.migrations (name) values ($1)", [name]);
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw new Error(`${name} failed and was undone: ${error.message}`, { cause: error });
    }
    console.log(`Applied ${name}`);
  }
  console.log("The database is up to date.");
} finally {
  await db.end();
}
