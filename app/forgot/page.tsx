import { emailCode } from "@/app/actions";
import { CodeForm } from "@/components/code-form";
import { Site } from "@/components/site";
import { Field, Hidden, Notice, one, type Search } from "@/components/ui";

export const metadata = { title: "Change your password" };

export default async function Forgot({ searchParams }: { searchParams: Search }) {
  const email = one((await searchParams).email);
  return (
    <Site>
      <section className="section wrap stack">
        <h1>Change your password</h1>
        <Notice search={searchParams} />
        {email ? <CodeForm email={email} purpose="password" /> : (
          <>
            <p>We’ll email you a code. Then you can choose a new password.</p>
            <form action={emailCode} className="form">
              <Hidden for="password" />
              <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
              <button className="btn">Email me a code</button>
            </form>
          </>
        )}
      </section>
    </Site>
  );
}
