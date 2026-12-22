import Link from "next/link";
import { signIn, signInWithGoogle } from "@/app/actions";
import { googleSignIn } from "@/lib/auth";
import { Site } from "@/components/site";
import { Field, Notice, type Search } from "@/components/ui";

export const metadata = { title: "Sign in" };

export default function SignIn({ searchParams }: { searchParams: Search }) {
  return (
    <Site>
      <section className="section wrap stack">
        <h1>Welcome back</h1>
        <Notice search={searchParams} />
        {googleSignIn && <form action={signInWithGoogle}><button className="btn btn-line">Continue with Google</button></form>}
        <form action={signIn} className="form">
          <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
          <Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>
          <button className="btn">Sign in</button>
        </form>
        <div className="row"><Link href="/forgot" className="textlink">Forgot your password?</Link><Link href="/join" className="textlink">New here? Join Bethel MYF</Link></div>
      </section>
    </Site>
  );
}
