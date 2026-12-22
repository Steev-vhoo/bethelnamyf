import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";

// Connects as the database owner, who bypasses the access rules. Only
// lib/auth.ts (sign-in) and lib/db.ts (everything else, as the person) use it.
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 15_000,
});
pool.on("error", (e) => console.error("Idle database connection closed:", e.message));
attachDatabasePool(pool);
