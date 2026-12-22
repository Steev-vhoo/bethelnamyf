import { confirmCode, emailCode } from "@/app/actions";
import { Field, Hidden } from "./ui";

export function CodeForm({ email, purpose }: { email: string; purpose: "join" | "password" }) {
  return (
    <>
      <p>Enter the 6-digit code we emailed to <b>{email}</b>. It works for 15 minutes.</p>
      <form action={confirmCode} className="form">
        <Hidden email={email} for={purpose} />
        <Field label="Code"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required /></Field>
        <button className="btn">Confirm my email</button>
      </form>
      <form action={emailCode}><Hidden email={email} for={purpose} /><button className="btn btn-line">Send it again</button></form>
    </>
  );
}
