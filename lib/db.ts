import "server-only";
import pg from "pg";
import { getUserId } from "./auth";
import { runAs } from "./run-as";
import { pool } from "./pool";

/** The same as rows, always as a visitor. For answers that are cached for everyone. */
export const publicRows = <T extends pg.QueryResultRow>(text: string, values: unknown[]) => runAs<T>(pool, null, text, values);

/**
 * rows<Member>`select * from members where id = ${id}`
 * Values are sent separately from the statement, never pasted into it, and the
 * database's access rules apply to whoever is signed in.
 */
export async function rows<T extends pg.QueryResultRow>(parts: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
  const text = parts.reduce((sql, part, i) => `${sql}$${i}${part}`);
  return runAs<T>(pool, await getUserId(), text, values);
}
