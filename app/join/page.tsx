import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmCode, createAccount, requestToJoin, resendCode, signInWithGoogle } from "@/app/actions";
import { Site } from "@/components/site";
import { Check, Field, Hidden, Notice, PersonFields, one, type Search } from "@/components/ui";
import { getMe } from "@/lib/session";

export const metadata = { title: "Join" };

export default async function Join({ searchParams }: { searchParams: Search }) {
  const me = await getMe();
  if (me?.member) redirect("/member");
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
              <Check name="over_18" required>I am 18 or over</Check>
              <Check name="feature_birthday">Feature me on the site in my birthday month. Only my first name, day and month are shown.</Check>
              <button className="btn">Send request</button>
            </form>
          </>
        ) : email ? (
          <>
            <p>We’ve sent an email to <b>{email}</b>. Enter the 6-digit code from it, or open the link in it.</p>
            <form action={confirmCode} className="form">
              <Hidden email={email} />
              <Field label="Code"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required /></Field>
              <button className="btn">Confirm my email</button>
            </form>
            <form action={resendCode}><Hidden email={email} /><button className="btn btn-line">Send it again</button></form>
          </>
        ) : (
          <>
            <p>First, create your sign-in. Accounts are for people aged 18 and over.</p>
            {process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on" && <form action={signInWithGoogle}><button className="btn btn-line">Continue with Google</button></form>}
            <form action={createAccount} className="form">
              <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
              <Field label="Password" hint="At least 8 characters"><input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
              <button className="btn">Continue</button>
            </form>
            <Link href="/sign-in" className="textlink">Already have an account? Sign in</Link>
          </>
        )}
      </section>
    </Site>
  );
}
