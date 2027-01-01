import { Icon } from "./icon";
import Link from "next/link";
import type { ReactNode } from "react";
import { MONTHS, tileParts } from "@/lib/format";
import { GOOD, MESSAGES } from "@/lib/messages";

export type Search = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

const LOGOS = [
  ["methodist-church-ghana", "The Methodist Church Ghana"],
  ["ydm", "Youth Development Ministry"],
  ["myf", "Methodist Youth Fellowship Ghana"],
];
/** With fold, only the MYF badge shows until someone points at it. The footer always shows all three. */
export const Logos = ({ size = 44, fold }: { size?: number; fold?: boolean }) => (
  <span className={fold ? "logos logos-fold" : "logos"}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {LOGOS.map(([f, alt]) => <img key={f} src={`/logos/${f}.png`} alt={alt} width={size} height={size} />)}
  </span>
);

export function DateTile({ date, plain }: { date: string; plain?: boolean }) {
  const t = tileParts(date);
  return (
    <div className={plain ? "tile tile-white" : "tile"}>
      <span>{t.day}</span><b>{t.n}</b><span>{t.month}</span>
    </div>
  );
}

export async function Notice({ search }: { search: Search }) {
  const s = await search;
  const code = one(s.m);
  const ref = /^[0-9A-Z]{5}$/.test(one(s.ref)) ? ` (Error ${one(s.ref)})` : "";
  if (!Object.hasOwn(MESSAGES, code)) return null;
  const good = GOOD.has(code);
  return <p className={good ? "notice" : "notice notice-bad"} role={good ? "status" : "alert"}>{MESSAGES[code]}{ref}</p>;
}

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);
export const Check = ({ name, children, checked, required }: { name: string; children: ReactNode; checked?: boolean; required?: boolean }) => (
  <label className="check"><input type="checkbox" name={name} defaultChecked={checked} required={required} /><span>{children}</span></label>
);

type Person = { first_name: string; last_name: string; phone: string | null; birth_day: number | null; birth_month: number | null };
export function PersonFields({ p, needBirthday }: { p?: Person | null; needBirthday?: boolean }) {
  return (
    <>
      <div className="pair">
        <Field label="First name"><input name="first_name" defaultValue={p?.first_name} required maxLength={80} autoComplete="given-name" /></Field>
        <Field label="Last name"><input name="last_name" defaultValue={p?.last_name} required maxLength={80} autoComplete="family-name" /></Field>
      </div>
      <Field label="Phone number"><input name="phone" type="tel" defaultValue={p?.phone ?? ""} minLength={7} maxLength={20} autoComplete="tel" /></Field>
      <div className="pair">
        <Field label="Birthday, day"><input name="birth_day" type="number" min={1} max={31} defaultValue={p?.birth_day ?? ""} required={needBirthday} /></Field>
        <Field label="Birthday, month">
          <select name="birth_month" defaultValue={p?.birth_month ?? ""} required={needBirthday}>
            <option value="">Choose</option>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Field>
      </div>
    </>
  );
}

export const Hidden = (v: Record<string, string>) => <>{Object.entries(v).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}</>;

export const Empty = ({ children }: { children: ReactNode }) => <p className="muted">{children}</p>;
export const Back = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="textlink back"><Icon of="next" />{children}</Link>;
