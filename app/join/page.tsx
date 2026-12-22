import Link from "next/link";
import { redirect } from "next/navigation";
import { emailCode, requestToJoin, signInWithGoogle } from "@/app/actions";
import { CodeForm } from "@/components/code-form";
import { Site } from "@/components/site";
import { Check, Field, Notice, PersonFields, one, type Search } from "@/components/ui";
import { canReturn, googleSignIn } from "@/lib/auth";
import { getMe } from "@/lib/session";

export const metadata = { title: "Join" };

export default async function Join({ searchParams }: { searchParams: Search }) {
  const me = await getMe();
  if (me?.member) redirect("/member");
  const needPassword = me && !(await canReturn(me.userId));
  const email = one((await searchParams).email);
  return (
    <Site>
      <section className="section wrap stack">
        <h1>Join Bethel MYF</h1>
        <Notice search={searchParams} />
        {me ? (
          <>
            <p>Your email is confirmed. Tell us who you are, and an admin will approve your account.</p>
            <form action={requestToJoin} className="form">
              <PersonFields needBirthday />
              {needPassword && <Field label="Choose a password" hint="At least 8 characters, for signing in next time"><input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></Field>}
              <Check name="over_18" required>I am 18 or over</Check>
              <Check name="feature_birthday">Feature me on the site in my birthday month. Only my first name, day and month are shown.</Check>
              <button className="btn">Send request</button>
            </form>
          </>
        ) : email ? (
          <CodeForm email={email} purpose="join" />
        ) : (
          <>
            <p>First, we’ll send a code to your email to check it’s yours. Accounts are for people aged 18 and over.</p>
            {googleSignIn && <form action={signInWithGoogle}><button className="btn btn-line">Continue with Google</button></form>}
            <form action={emailCode} className="form">
              <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
              <button className="btn">Email me a code</button>
            </form>
            <Link href="/sign-in" className="textlink">Already have an account? Sign in</Link>
          </>
        )}
      </section>
    </Site>
  );
}
