import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

// Acts as the signed-in person, so the database's access rules always apply.
export async function db() {
  const store = await cookies();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Pages cannot set cookies while rendering. proxy.ts has already refreshed them.
          }
        },
      },
    },
  );
}

type Result<T> = { data: T; error: { message: string } | null };

// Never show an empty list when the truth is that loading failed.
export function must<T>({ data, error }: Result<T>): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
