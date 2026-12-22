import { forgotPassword } from "@/app/actions";
import { Site } from "@/components/site";
import { Field, Notice, type Search } from "@/components/ui";

export const metadata = { title: "Forgot your password" };

export default function Forgot({ searchParams }: { searchParams: Search }) {
  return (
    <Site>
      <section className="section wrap stack">
        <h1>Forgot your password?</h1>
        <Notice search={searchParams} />
        <p>We’ll email you a link to choose a new one.</p>
        <form action={forgotPassword} className="form">
          <Field label="Email"><input name="email" type="email" required autoComplete="email" /></Field>
          <button className="btn">Send the link</button>
        </form>
      </section>
    </Site>
  );
}
