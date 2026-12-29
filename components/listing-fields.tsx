import { KINDS } from "@/lib/listings";
import type { Listing } from "@/lib/types";
import { PhotoInput } from "./photo-input";
import { Photo } from "./society";
import { Check, Field, Hidden } from "./ui";

const EXAMPLE = { item: "Homemade shito", business: "Grace Hair Salon", service: "Phone repairs" };

/** What a listing says. agree is what the person ticks; kind is set when they are adding to one part only. */
export const ListingFields = ({ l, phone, kind, agree = "Show my name, this number and the picture to anyone on the site" }: { l?: Listing; phone: string; kind?: Listing["kind"]; agree?: string }) => (
  <>
    {kind ? <Hidden kind={kind} /> : <Field label="What is it?"><select name="kind" defaultValue={l?.kind ?? "item"}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.one}</option>)}</select></Field>}
    <Field label="Name"><input name="name" required maxLength={80} defaultValue={l?.name} placeholder={EXAMPLE[kind ?? l?.kind ?? "item"]} /></Field>
    <Field label="About it" hint="What people get, sizes, opening days or how to book"><textarea name="about" required rows={4} maxLength={1000} defaultValue={l?.about} /></Field>
    <div className="pair">
      <Field label="Price, if you want to show it" hint="For example, GH₵ 40 a jar, or From GH₵ 100"><input name="price" maxLength={60} defaultValue={l?.price ?? ""} /></Field>
      <Field label="Where, if it helps" hint="For example, New Aplaku, or Online"><input name="place" maxLength={120} defaultValue={l?.place ?? ""} /></Field>
    </div>
    <Field label="Phone or WhatsApp number" hint="Anyone on the site will see this number"><input name="phone" type="tel" required pattern="\+?[0-9][0-9 ]{8,18}" title="Use digits only, such as 024 555 0100" autoComplete="tel" defaultValue={l?.phone ?? phone} /></Field>
    {l?.picture_id && <Photo id={l.picture_id} alt="The picture now" className="mine-now" />}
    <Field label={l?.picture_id ? "New picture" : "Picture"} hint={l?.picture_id ? "Leave empty to keep this one" : "It helps people choose. If someone is in it, ask them first"}><PhotoInput /></Field>
    {l?.picture_id && <Check name="no_picture">Remove the picture</Check>}
    <Check name="agreed" required>{agree}</Check>
  </>
);
