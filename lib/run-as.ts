import pg from "pg";

const { DATE, TIMESTAMPTZ, INT8 } = pg.types.builtins;
const types = {
  getTypeParser(oid: number, format?: "text" | "binary") {
    if (oid === DATE || oid === TIMESTAMPTZ) return (v: string) => v;
    if (oid === INT8) return Number; // pesewas and counts, far below the safe limit
    return pg.types.getTypeParser(oid, format);
  },
} as pg.CustomTypesConfig;

/**
 * Runs one statement as a person, or as a visitor when userId is null.
 * The website connects as the database owner, who may see everything, so this
 * steps down to a limited role first. Both settings end with the transaction,
 * so the next person to use the connection starts clean.
 */
export async function runAs<T extends pg.QueryResultRow>(pool: pg.Pool, userId: string | null, text: string, values: unknown[] = []): Promise<T[]> {
  if (userId !== null && !/^[0-9a-f-]{36}$/i.test(userId)) throw new Error("Bad user id");
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query(`begin; set local role ${userId ? "myf_signed_in" : "myf_visitor"}; set local app.user_id = '${userId ?? ""}'`);
    // "extended" makes the driver refuse more than one statement at a time.
    const one = { text, values, types, queryMode: "extended" };
    const { rows } = await client.query<T>(one);
    await client.query("commit");
    return rows;
  } catch (error) {
    await client.query("rollback").catch((e: Error) => { broken = e; });
    throw error;
  } finally {
    client.release(broken);
  }
}
