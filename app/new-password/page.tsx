import { newPassword } from "@/app/actions";
import { Site } from "@/components/site";
import { Field, Notice, type Search } from "@/components/ui";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Choose a new password" };

export default async function NewPassword({ searchParams }: { searchParams: Search }) {
  await requireUser();
  return (
    <Site>
      <section className="section wrap stack">
        <h1>Choose a new password</h1>
        <Notice search={searchParams} />
        <form action={newPassword} className="form">
          <Field label="New password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <button className="btn">Save password</button>
        </form>
      </section>
    </Site>
  );
}
